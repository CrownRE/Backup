import { Component }    from "react";
import { AppProvider, useApp }  from "./context/AppContext";
import { Sidebar }      from "./components/layout/Sidebar";
import { Topbar }       from "./components/layout/Topbar";
import { BottomNav }    from "./components/layout/BottomNav";
import { Router }       from "./Router";
import { NewLeaseDrawer } from "./components/leases/NewLeaseDrawer";

class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(e) { return { error: e }; }
  render() {
    if (this.state.error) return (
      <div style={{ padding: 32 }}>
        <h2>Something went wrong</h2>
        <pre style={{ color: "red", fontSize: 12, whiteSpace: "pre-wrap" }}>{this.state.error.message}</pre>
        <button onClick={() => this.setState({ error: null })}>Try again</button>
      </div>
    );
    return this.props.children;
  }
}

function Shell() {
  const { drawer, closeDrawer } = useApp();

  return (
    <>
      {/* Mobile bottom nav lives outside .wrap so position:fixed is never clipped */}
      <BottomNav />

      <div className="wrap">
        <div className="inner">
          <Sidebar />
          <div className="main">
            <Topbar />
            <div className="ct">
              <Router />
            </div>
          </div>
        </div>
      </div>

      {/* Global Drawers */}
      {drawer === "new-lease" && <NewLeaseDrawer onClose={closeDrawer} />}
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <ErrorBoundary>
        <Shell />
      </ErrorBoundary>
    </AppProvider>
  );
}
