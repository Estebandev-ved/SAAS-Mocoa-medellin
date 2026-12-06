import { iniciales } from '../../utils/colorNegocio';

// El monograma del negocio (sus iniciales sobre el color del negocio), igual que en la caja.
export default function Monograma({ nombre, tamano = 56 }) {
    return (
        <span
            aria-hidden="true"
            className="shrink-0 inline-flex items-center justify-center rounded-2xl bg-accent text-bg font-head font-bold select-none"
            style={{ width: tamano, height: tamano, fontSize: tamano * 0.38 }}
        >
            {iniciales(nombre)}
        </span>
    );
}
