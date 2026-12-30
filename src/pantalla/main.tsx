import { Component, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { pintarMateria } from './materia.ts';
import './estilos.css';

class Red extends Component<{ children: ReactNode }, { error?: string }> {
  override state: { error?: string } = {};
  static getDerivedStateFromError(error: Error) {
    return { error: error.message };
  }
  override render() {
    if (this.state.error === undefined) return this.props.children;
    return (
      <main className="falla" role="alert">
        <h1>La obra se detuvo</h1>
        <p>{this.state.error}</p>
        <button className="losa" onClick={() => location.reload()}>Volver a cargar</button>
      </main>
    );
  }
}

pintarMateria();
createRoot(document.getElementById('raiz')!).render(
  <Red>
    <App />
  </Red>,
);
