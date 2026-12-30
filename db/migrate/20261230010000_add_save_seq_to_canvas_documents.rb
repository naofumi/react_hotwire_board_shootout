class AddSaveSeqToCanvasDocuments < ActiveRecord::Migration[8.1]
  def change
    add_column :canvas_documents, :save_seq, :integer, null: false, default: 0
  end
end
