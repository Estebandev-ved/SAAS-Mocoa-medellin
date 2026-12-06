import React from 'react';
import { Link } from 'react-router-dom';
import { Store, LineChart, Smartphone } from 'lucide-react';
import Logo from './Logo';

const PUNTOS = [
    { icono: Smartphone, titulo: 'Vende y cobra desde el celular', texto: 'Tu caja siempre a la mano, con o sin señal.' },
    { icono: LineChart, titulo: 'Mira cuánto ganas cada día', texto: 'Ventas, gastos y ganancia sin hacer cuentas.' },
    { icono: Store, titulo: 'Todo tu negocio en un solo lugar', texto: 'Inventario, clientes y pedidos ordenados.' },
];

// Marco de las pantallas de entrada (iniciar sesión y crear cuenta): marca a la izquierda en pantallas grandes,
// formulario a la derecha. En el celular queda solo el formulario con el logo arriba.
export default function AuthLayout({ children, ancho = 'max-w-md' }) {
    return (
        <div className="min-h-screen bg-bg2 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
            <aside className="hidden lg:flex flex-col justify-between bg-inverse text-inverse-text p-12 xl:p-16 relative overflow-hidden">
                <div aria-hidden="true" className="absolute -bottom-40 -left-32 w-[32rem] h-[32rem] rounded-full bg-accent/20 blur-[110px]" />
                <Link to="/" className="relative no-underline w-fit"><Logo size={40} tone="light" /></Link>
                <div className="relative">
                    <h2 className="font-head text-4xl xl:text-5xl font-bold leading-[1.1] max-w-md">
                        Tu negocio, ordenado y a la vista.
                    </h2>
                    <ul className="mt-10 space-y-6 max-w-md list-none p-0">
                        {PUNTOS.map(({ icono: Icono, titulo, texto }) => (
                            <li key={titulo} className="flex gap-4">
                                <span className="shrink-0 w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center"><Icono size={20} aria-hidden="true" /></span>
                                <span><b className="block font-semibold">{titulo}</b><span className="text-sm opacity-70">{texto}</span></span>
                            </li>
                        ))}
                    </ul>
                </div>
                <p className="relative text-sm opacity-50">© Antigravity</p>
            </aside>

            <main className="flex flex-col items-center justify-center px-6 py-10 min-h-screen">
                <Link to="/" className="lg:hidden no-underline mb-8"><Logo size={40} tone="dark" /></Link>
                <div className={`w-full ${ancho}`}>{children}</div>
            </main>
        </div>
    );
}
