import { StrictMode, Component } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './App.css'
import App from './App.jsx'

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("App Render Error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: "40px", fontFamily: "system-ui, sans-serif", maxWidth: "600px", margin: "60px auto", textAlign: "center", background: "#ffffff", borderRadius: "12px", boxShadow: "0 4px 20px rgba(0,0,0,0.08)", border: "1px solid #e5e7eb" }}>
          <h2 style={{ color: "#ef4444", marginBottom: "12px", fontSize: "20px", fontWeight: "600" }}>Application Error Detected</h2>
          <p style={{ color: "#4b5563", fontSize: "14px", marginBottom: "20px" }}>
            {this.state.error ? this.state.error.message : "An unexpected UI render error occurred."}
          </p>
          <button 
            onClick={() => {
              localStorage.removeItem("warranty_products_v4");
              localStorage.removeItem("warranty_customer_logged_in");
              localStorage.removeItem("warranty_customer_email");
              window.location.reload();
            }}
            style={{ padding: "10px 20px", background: "#2563eb", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "14px", fontWeight: "500" }}
          >
            Reset Cached State & Reload Application →
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)

