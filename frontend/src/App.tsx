import { Board } from "./components/Board";
import { AiDecomposeForm } from "./components/AiDecomposeForm";

function App() {
  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <header className="border-b border-gray-800">
        <div className="container mx-auto px-4 py-6">
          <h1 className="text-2xl font-bold">Linear-style Task Tracker</h1>
        </div>
      </header>
      <main>
        <div className="container mx-auto px-4 pt-6">
          <AiDecomposeForm />
        </div>
        <Board />
      </main>
    </div>
  )
}

export default App;
