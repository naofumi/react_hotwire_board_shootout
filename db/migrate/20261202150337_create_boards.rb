class CreateBoards < ActiveRecord::Migration[8.1]
  def change
    create_table :boards do |t|
      t.string :title, null: false

      t.timestamps
    end
    add_index :boards, :title, unique: true
  end
end
