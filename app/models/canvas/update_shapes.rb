class Canvas::UpdateShapes
  class InvalidUpdate < StandardError; end
  class OutOfOrder < StandardError; end
  class ForcedError < StandardError; end

  UPSERT_KEYS = %w[id type x y width height text z_index].freeze

  def self.call(document_id:, seq:, upserts: nil, deletes: nil, force_error: false)
    new(document_id:, seq:, upserts:, deletes:, force_error:).call
  end

  def initialize(document_id:, seq:, upserts: nil, deletes: nil, force_error: false)
    @document_id = document_id
    @force_error = force_error
    @upserts = Array(upserts)
    begin
      @seq = Integer(seq)
    rescue ArgumentError, TypeError
      raise InvalidUpdate, "seq must be an integer"
    end
    begin
      @deletes = Array(deletes).map { |id| Integer(id) }
    rescue ArgumentError, TypeError
      raise InvalidUpdate, "delete ids must be integers"
    end
  end

  def call
    Canvas::Document.transaction do
      document = Canvas::Document.lock.find(@document_id)
      raise OutOfOrder, "save seq must be #{document.save_seq + 1}" unless @seq == document.save_seq + 1
      raise ForcedError, "forced_save_failure" if @force_error

      if @deletes.any?
        document.shapes.where(id: @deletes).delete_all
      end

      @upserts.each do |raw|
        apply_upsert!(document, normalize_attrs(raw))
      end

      document.update_columns(save_seq: @seq, updated_at: Time.current)
      document.reload
    end
  end

  private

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
      begin
        attrs["id"] = Integer(attrs["id"])
      rescue ArgumentError, TypeError
        raise InvalidUpdate, "shape id must be an integer"
      end
    end

    if attrs.key?("type")
      attrs["shape_type"] = attrs.delete("type")
    end

    %w[x y width height z_index].each do |key|
      next unless attrs.key?(key)
      next if attrs[key].nil?

      begin
        attrs[key] = Integer(attrs[key])
      rescue ArgumentError, TypeError
        raise InvalidUpdate, "#{key} must be an integer"
      end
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
    raise InvalidUpdate, shape.errors.full_messages.to_sentence unless shape.valid?

    shape.save!
  end
end
