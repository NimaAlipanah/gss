import { AuthProvider } from './context/AuthContext';
import { InternshipRoutes } from './routes';

export default function App() {
  return (
    <AuthProvider>
      <InternshipRoutes />
    </AuthProvider>
  );
}
