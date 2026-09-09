/**
 * App Router templates remount for each route, so this class runs once per
 * navigation without adding client-side state or delaying the destination.
 */
export default function RouteTemplate({ children }: { children: React.ReactNode }) {
    return <div className="route-transition min-h-dvh">{children}</div>;
}
