class CreateCanvasDocuments < ActiveRecord::Migration[8.1]
  def change
    create_table :canvas_documents do |t|
      t.string :title, null: false

      t.timestamps
    end
    add_index :canvas_documents, :title, unique: true
  end
end
