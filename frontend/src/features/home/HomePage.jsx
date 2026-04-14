import { useAuthStore } from '../../core/store/authStore.js';

export default function HomePage() {
  const user = useAuthStore((s) => s.user);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h1 className="text-2xl font-semibold text-slate-800">
          Welcome, {user?.username} 👋
        </h1>
        <p className="mt-1 text-slate-500">
          This is the home tab. Add new feature modules under{' '}
          <code className="rounded bg-slate-100 px-1 py-0.5 text-sm">src/features</code>{' '}
          and register them in{' '}
          <code className="rounded bg-slate-100 px-1 py-0.5 text-sm">tabs.config.js</code>.
        </p>
      </div>
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Your profile
        </h2>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
          <dt className="text-slate-500">Email</dt>
          <dd className="col-span-2 text-slate-800">{user?.email}</dd>
          <dt className="text-slate-500">Role</dt>
          <dd className="col-span-2 text-slate-800">{user?.role}</dd>
          <dt className="text-slate-500">Joined</dt>
          <dd className="col-span-2 text-slate-800">{user?.createdAt}</dd>
        </dl>
      </div>
    </div>
  );
}
