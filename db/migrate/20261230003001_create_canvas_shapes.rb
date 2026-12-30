class CreateCanvasShapes < ActiveRecord::Migration[8.1]
  def change
    create_table :canvas_shapes do |t|
      t.references :canvas_document, null: false, foreign_key: true
      t.string :shape_type, null: false
      t.integer :x, null: false
      t.integer :y, null: false
      t.integer :width
      t.integer :height
      t.string :text
      t.integer :z_index, null: false

      t.timestamps
    end
    add_index :canvas_shapes, [ :canvas_document_id, :z_index ]
  end
end
