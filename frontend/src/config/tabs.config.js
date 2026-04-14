import FriendsPage from '../features/friends/FriendsPage.jsx';
import ChatPage from '../features/chat/ChatPage.jsx';
import SettingsPage from '../features/settings/SettingsPage.jsx';

// Register a new feature tab by adding an entry here.
// Each entry: { path, label, icon, component }
// Use path: '/<name>/*' if the feature has nested routes.
export const tabs = [
  { path: '/', label: 'Friends', icon: '🙂', component: FriendsPage },
  { path: '/chat/*', label: 'Chat', icon: '💬', component: ChatPage },
  { path: '/settings', label: 'Settings', icon: '⚙️', component: SettingsPage },
];
