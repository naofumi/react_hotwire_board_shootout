class CreatePropertiesDocuments < ActiveRecord::Migration[8.1]
  def change
    create_table :properties_documents do |t|
      t.string :title, null: false
      t.timestamps
    end
    add_index :properties_documents, :title, unique: true
  end
end
