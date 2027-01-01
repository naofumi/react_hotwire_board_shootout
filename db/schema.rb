# This file is auto-generated from the current state of the database. Instead
# of editing this file, please use the migrations feature of Active Record to
# incrementally modify your database, and then regenerate this schema definition.
#
# This file is the source Rails uses to define your schema when running `bin/rails
# db:schema:load`. When creating a new database, `bin/rails db:schema:load` tends to
# be faster and is potentially less error prone than running all of your
# migrations from scratch. Old migrations may fail to apply correctly if those
# migrations use external dependencies or application code.
#
# It's strongly recommended that you check this file into your version control system.

ActiveRecord::Schema[8.1].define(version: 2027_01_01_090001) do
  create_table "boards", force: :cascade do |t|
    t.string "title", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["title"], name: "index_boards_on_title", unique: true
  end

  create_table "canvas_documents", force: :cascade do |t|
    t.string "title", null: false
    t.integer "save_seq", default: 0, null: false
    t.integer "save_epoch", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["title"], name: "index_canvas_documents_on_title", unique: true
  end

  create_table "canvas_shapes", force: :cascade do |t|
    t.integer "canvas_document_id", null: false
    t.string "shape_type", null: false
    t.integer "x", null: false
    t.integer "y", null: false
    t.integer "width"
    t.integer "height"
    t.string "text"
    t.integer "z_index", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["canvas_document_id", "z_index"], name: "index_canvas_shapes_on_canvas_document_id_and_z_index"
    t.index ["canvas_document_id"], name: "index_canvas_shapes_on_canvas_document_id"
  end

  create_table "cards", force: :cascade do |t|
    t.integer "column_id", null: false
    t.string "title", null: false
    t.integer "position", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["column_id", "position"], name: "index_cards_on_column_id_and_position"
    t.index ["column_id"], name: "index_cards_on_column_id"
  end

  create_table "columns", force: :cascade do |t|
    t.integer "board_id", null: false
    t.string "title", null: false
    t.integer "position", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["board_id", "position"], name: "index_columns_on_board_id_and_position"
    t.index ["board_id", "title"], name: "index_columns_on_board_id_and_title", unique: true
    t.index ["board_id"], name: "index_columns_on_board_id"
  end

  create_table "properties_documents", force: :cascade do |t|
    t.string "title", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["title"], name: "index_properties_documents_on_title", unique: true
  end

  create_table "properties_shapes", force: :cascade do |t|
    t.integer "properties_document_id", null: false
    t.string "shape_type", null: false
    t.integer "x", null: false
    t.integer "y", null: false
    t.integer "width", null: false
    t.integer "height", null: false
    t.integer "rotation", default: 0, null: false
    t.integer "corner_radius", default: 0, null: false
    t.string "fill", default: "#808080", null: false
    t.float "fill_opacity", default: 1.0, null: false
    t.string "stroke", default: "#000000", null: false
    t.integer "stroke_width", default: 1, null: false
    t.float "stroke_opacity", default: 1.0, null: false
    t.float "opacity", default: 1.0, null: false
    t.boolean "constraint_left", default: false, null: false
    t.boolean "constraint_right", default: false, null: false
    t.boolean "constraint_top", default: false, null: false
    t.boolean "constraint_bottom", default: false, null: false
    t.boolean "constraint_center_h", default: false, null: false
    t.boolean "constraint_center_v", default: false, null: false
    t.string "text", default: "", null: false
    t.integer "font_size", default: 16, null: false
    t.integer "font_weight", default: 400, null: false
    t.string "text_align", default: "left", null: false
    t.integer "z_index", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["properties_document_id", "z_index"], name: "index_properties_shapes_on_properties_document_id_and_z_index"
    t.index ["properties_document_id"], name: "index_properties_shapes_on_properties_document_id"
  end

  add_foreign_key "canvas_shapes", "canvas_documents"
  add_foreign_key "cards", "columns"
  add_foreign_key "columns", "boards"
  add_foreign_key "properties_shapes", "properties_documents"
end
