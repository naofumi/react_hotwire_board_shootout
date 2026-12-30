class Canvas::UpdateShapes
  class InvalidUpdate < StandardError; end

  class SequenceError < StandardError
    attr_reader :code, :save_seq, :save_epoch

    def initialize(code, save_seq:, save_epoch:)
      @code = code
      @save_seq = save_seq
      @save_epoch = save_epoch
      super(code)
    end
  end

  class ForcedError < StandardError
    attr_reader :save_seq, :save_epoch

    def initialize(save_seq:, save_epoch:)
      @save_seq = save_seq
      @save_epoch = save_epoch
      super("forced_save_failure")
    end
  end

  UPSERT_KEYS = %w[id type x y width height text z_index].freeze
  # Brief poll outside the row lock so an early seq can land after its
  # predecessor without a client resend (which would drop X-Force-Error).
  PREDECESSOR_WAIT_SECONDS = 0.25
  PREDECESSOR_POLL_SECONDS = 0.01

  def self.call(document_id:, seq:, epoch:, upserts: nil, deletes: nil, force_error: false)
    new(document_id:, seq:, epoch:, upserts:, deletes:, force_error:).call
  end

  def initialize(document_id:, seq:, epoch:, upserts: nil, deletes: nil, force_error: false)
    @document_id = document_id
    @force_error = force_error
    @upserts = Array(upserts)
    @seq = strict_integer(seq, "seq")
    @epoch = strict_integer(epoch, "epoch")
    begin
      @deletes = Array(deletes).map { |id| strict_integer(id, "delete id") }
    rescue InvalidUpdate
      raise InvalidUpdate, "delete ids must be integers"
    end
  end

  def call
    wait_for_predecessor!

    forced = nil

    document = Canvas::Document.transaction do
      document = Canvas::Document.lock.find(@document_id)

      if @epoch != document.save_epoch
        raise SequenceError.new("stale_epoch", save_seq: document.save_seq, save_epoch: document.save_epoch)
      end

      expected = document.save_seq + 1
      if @seq < expected
        raise SequenceError.new("seq_stale", save_seq: document.save_seq, save_epoch: document.save_epoch)
      end
      if @seq > expected
        raise SequenceError.new(
          "predecessor_pending",
          save_seq: document.save_seq,
          save_epoch: document.save_epoch
        )
      end

      if @force_error
        new_epoch = document.save_epoch + 1
        document.update_columns(save_epoch: new_epoch, updated_at: Time.current)
        # Raise after commit so the epoch bump survives the failure response.
        forced = ForcedError.new(save_seq: document.save_seq, save_epoch: new_epoch)
        next nil
      end

      if @deletes.any?
        document.shapes.where(id: @deletes).delete_all
      end

      @upserts.each do |raw|
        apply_upsert!(document, normalize_attrs(raw))
      end

      document.update_columns(save_seq: @seq, updated_at: Time.current)
      document.reload
    end

    raise forced if forced

    document
  end

  private

  def wait_for_predecessor!
    document = Canvas::Document.find(@document_id)
    return unless @epoch == document.save_epoch

    expected = document.save_seq + 1
    return unless @seq > expected

    deadline = Process.clock_gettime(Process::CLOCK_MONOTONIC) + PREDECESSOR_WAIT_SECONDS
    while Process.clock_gettime(Process::CLOCK_MONOTONIC) < deadline
      sleep PREDECESSOR_POLL_SECONDS
      document.reload
      break if @epoch != document.save_epoch
      break if @seq <= document.save_seq + 1
    end
  end

  def strict_integer(value, label)
    case value
    when Integer
      value
    when Float
      unless value.finite? && value == value.to_i
        raise InvalidUpdate, "#{label} must be an integer"
      end
      value.to_i
    when String
      unless value.match?(/\A-?\d+\z/)
        raise InvalidUpdate, "#{label} must be an integer"
      end
      Integer(value, 10)
    when nil
      raise InvalidUpdate, "#{label} must be an integer"
    else
      raise InvalidUpdate, "#{label} must be an integer"
    end
  end

  def normalize_attrs(raw)
    raise InvalidUpdate, "shape attrs required" if raw.blank?

    hash =
      case raw
      when ActionController::Parameters
        raw.to_unsafe_h
      when Hash
        raw
      else
        raw.to_h
      end
    attrs = hash.stringify_keys.slice(*UPSERT_KEYS)
    raise InvalidUpdate, "shape attrs required" if attrs.empty?

    if attrs.key?("id") && !attrs["id"].nil?
      attrs["id"] = strict_integer(attrs["id"], "shape id")
    end

    if attrs.key?("type")
      attrs["shape_type"] = attrs.delete("type")
    end

    %w[x y width height z_index].each do |key|
      next unless attrs.key?(key)
      next if attrs[key].nil?

      attrs[key] = strict_integer(attrs[key], key)
    end

    attrs
  end

  def apply_upsert!(document, attrs)
    id = attrs["id"]
    shape =
      if id
        existing = Canvas::Shape.find_by(id: id)
        if existing && existing.canvas_document_id != document.id
          raise InvalidUpdate, "shape belongs to another document"
        end
        existing || document.shapes.build(id: id)
      else
        document.shapes.build
      end

    assignable = attrs.except("id")
    raise InvalidUpdate, "shape attrs required" if assignable.empty? && shape.new_record?

    shape.assign_attributes(assignable) if assignable.any?
    # InvalidUpdate does not bump save_epoch: the client should correct and
    # resend the same seq. save_seq did not advance, so later in-flight seqs
    # stay blocked on predecessor_pending until this seq succeeds.
    raise InvalidUpdate, shape.errors.full_messages.to_sentence unless shape.valid?

    shape.save!
  end
end
