import { BrowserRouter, Route, Routes } from "react-router-dom"
import BoardPage from "./BoardPage"

export default function App() {
  return (
    <BrowserRouter basename="/react">
      <Routes>
        <Route path="/" element={<BoardPage />} />
        <Route path="/cards/:id" element={<BoardPage />} />
      </Routes>
    </BrowserRouter>
  )
}
