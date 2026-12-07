import { Skeleton } from '../Skeleton';

// Lo que se ve mientras llegan los datos de la caja: la misma forma de la pantalla, no un círculo girando.
export function EsqueletoInicio() {
    return (
        <div role="status" aria-label="Cargando tu día" className="space-y-6">
            <div className="rounded-3xl border border-border bg-bg p-6 sm:p-8 grid gap-8 lg:grid-cols-[1.3fr_1fr] items-center">
                <div>
                    <Skeleton className="h-3 w-24 mb-4" />
                    <Skeleton className="h-14 w-64 max-w-full mb-4" />
                    <Skeleton className="h-3 w-56 max-w-full mb-8" />
                    <Skeleton className="h-3 w-full max-w-md rounded-full" />
                </div>
                <div className="flex items-center gap-5">
                    <Skeleton className="w-32 h-32 rounded-full shrink-0" />
                    <div className="flex-1"><Skeleton className="h-4 w-24 mb-3" /><Skeleton className="h-3 w-32" /></div>
                </div>
            </div>
            <div className="grid gap-6 lg:grid-cols-3">
                {[0, 1, 2].map((i) => (
                    <div key={i} className="rounded-2xl border border-border bg-bg p-5 space-y-4">
                        <Skeleton className="h-4 w-36" />
                        <Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-5/6" /><Skeleton className="h-3 w-2/3" />
                    </div>
                ))}
            </div>
        </div>
    );
}

export function EsqueletoEstadisticas() {
    return (
        <div role="status" aria-label="Cargando tus estadísticas" className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="col-span-2 rounded-2xl border border-border bg-bg p-6"><Skeleton className="h-3 w-40 mb-4" /><Skeleton className="h-12 w-56 max-w-full" /></div>
                {[0, 1].map((i) => (
                    <div key={i} className="rounded-2xl border border-border bg-bg p-5"><Skeleton className="h-3 w-16 mb-3" /><Skeleton className="h-7 w-24" /></div>
                ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {[0, 1].map((i) => (
                    <div key={i} className="rounded-2xl border border-border bg-bg p-5"><Skeleton className="h-4 w-40 mb-5" /><Skeleton className="h-36 w-full" /></div>
                ))}
            </div>
        </div>
    );
}
