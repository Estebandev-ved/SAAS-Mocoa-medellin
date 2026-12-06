import Dashboard from './Dashboard';
import InicioCaja from '../components/InicioCaja';
import { usePlan } from '../components/PlanGate';
import { esPlanCaja } from '../utils/planFeatures';

// Los planes con caja (Emprendedor, Universitario) no usan el bot: su portada es el día de su caja.
export default function InicioPage() {
    const { plan } = usePlan();
    return esPlanCaja(plan) ? <InicioCaja /> : <Dashboard />;
}
