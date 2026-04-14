export default function Avatar({ user, size = 40, className = '' }) {
  const s = `${size}px`;
  if (user?.avatarUrl) {
    return (
      <img
        src={user.avatarUrl}
        alt=""
        style={{ width: s, height: s }}
        className={`rounded-full object-cover ${className}`}
      />
    );
  }
  return (
    <div
      style={{ width: s, height: s, fontSize: size * 0.4 }}
      className={`flex items-center justify-center rounded-full bg-indigo-100 font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 ${className}`}
    >
      {user?.username?.slice(0, 1).toUpperCase() || '?'}
    </div>
  );
}
