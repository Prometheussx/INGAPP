import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import Login from './pages/auth/Login';
import About from './pages/About';
import Community from './pages/Community';
import Method from './pages/Method';
import StudentLayout from './pages/student/StudentLayout';
import Dashboard from './pages/student/Dashboard';
import Lessons from './pages/student/Lessons';
import Settings from './pages/student/Settings';
import Register from './pages/auth/Register/Register';
import AdminLogin from './pages/Admin/AdminLogin';
import AdminPanel from './pages/Admin/AdminPanel';
import AdminDashboard from './pages/Admin/AdminDashboard';
import AdminLessons from './pages/Admin/AdminLessons';
import AdminAnnouncements from './pages/Admin/AdminAnnouncements';
import AdminClubs from './pages/Admin/AdminClubs';
import AdminUsers from './pages/Admin/AdminUsers';
import AdminCommunity from './pages/Admin/AdminCommunity';
import StudentClubs from './pages/student/StudentClubs';
import StudentClubDetail from './pages/student/StudentClubDetail';
import StudentLeaderboard from './pages/student/StudentLeaderboard';
import Premium from './pages/student/Premium';
import Shop from './pages/student/Shop';
import AuthGuard from './components/AuthGuard';
import UnitDetail from './pages/student/UnitDetail';
import ContentDetail from './pages/student/ContentDetail';
import ErrorBoundary from './components/ErrorBoundary';

function App() {
  return (
    <BrowserRouter>
      <ErrorBoundary>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/about" element={<About />} />
          <Route path="/community" element={<Community />} />
          <Route path="/method" element={<Method />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin/panel" element={<AuthGuard role="admin"><AdminPanel /></AuthGuard>}>
            <Route index element={<AdminDashboard />} />
            <Route path="lessons" element={<AdminLessons />} />
            <Route path="clubs" element={<AdminClubs />} />
            <Route path="community" element={<AdminCommunity />} />
            <Route path="announcements" element={<AdminAnnouncements />} />
            <Route path="users" element={<AdminUsers />} />
          </Route>
          <Route path="/dashboard" element={<AuthGuard><StudentLayout /></AuthGuard>}>
            <Route index element={<Dashboard />} />
            <Route path="lessons" element={<Lessons />} />
            <Route path="clubs" element={<StudentClubs />} />
            <Route path="clubs/:clubId" element={<StudentClubDetail />} />
            <Route path="leaderboard" element={<StudentLeaderboard />} />
            <Route path="premium" element={<Premium />} />
            <Route path="shop" element={<Shop />} />
            <Route path="settings" element={<Settings />} />
            <Route path="units/:unitId" element={<UnitDetail />} />
            <Route path="units/:unitId/contents/:contentId" element={<ContentDetail />} />
          </Route>
        </Routes>
      </ErrorBoundary>
    </BrowserRouter>
  );
}

export default App;
