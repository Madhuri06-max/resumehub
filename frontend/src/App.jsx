import { useState } from "react";

function App() {
  const [message, setMessage] = useState("");

  const fetchBackend = async () => {
    const res = await fetch("http://127.0.0.1:8000/");
    const data = await res.json();
    setMessage(data.message);
  };

  return (
    <div style={{ textAlign: "center", marginTop: "50px" }}>
      <h1>ResumeHub 🚀</h1>

      <button onClick={fetchBackend}>
        Connect Backend
      </button>

      <p>{message}</p>
    </div>
  );
}

export default App;