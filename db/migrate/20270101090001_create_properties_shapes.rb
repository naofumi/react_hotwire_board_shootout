class CreatePropertiesShapes < ActiveRecord::Migration[8.1]
  def change
    create_table :properties_shapes do |t|
      t.references :properties_document, null: false, foreign_key: true
      t.string :shape_type, null: false
      t.integer :x, null: false
      t.integer :y, null: false
      t.integer :width, null: false
      t.integer :height, null: false
      t.integer :rotation, null: false, default: 0
      t.integer :corner_radius, null: false, default: 0
      t.string :fill, null: false, default: "#808080"
      t.float :fill_opacity, null: false, default: 1.0
      t.string :stroke, null: false, default: "#000000"
      t.integer :stroke_width, null: false, default: 1
      t.float :stroke_opacity, null: false, default: 1.0
      t.float :opacity, null: false, default: 1.0
      t.boolean :constraint_left, null: false, default: false
      t.boolean :constraint_right, null: false, default: false
      t.boolean :constraint_top, null: false, default: false
      t.boolean :constraint_bottom, null: false, default: false
      t.boolean :constraint_center_h, null: false, default: false
      t.boolean :constraint_center_v, null: false, default: false
      t.string :text, null: false, default: ""
      t.integer :font_size, null: false, default: 16
      t.integer :font_weight, null: false, default: 400
      t.string :text_align, null: false, default: "left"
      t.integer :z_index, null: false
      t.timestamps
    end

    add_index :properties_shapes, [ :properties_document_id, :z_index ]
  end
end
