import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

// Route guards & Context
import { PrivateRoute, GuestRoute } from './components/RouteGuards';
import { useAuth } from './context/AuthContext';
import ChatbotWidget from './components/ChatbotWidget';

// Auth pages
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';

// Home pages (role-specific)
import StudentHome from './pages/student/StudentHome';
import AssessmentPage from './pages/student/AssessmentPage';
import BookingPage from './pages/student/BookingPage';
import StudentChatPage from './pages/student/StudentChatPage';
import ResourcesPage from './pages/student/ResourcesPage';
import StudentProfilePage from './pages/student/StudentProfilePage';
import ProgressPage from './pages/student/ProgressPage';
import ReferralsPage from './pages/student/ReferralsPage';
import PeerHome from './pages/peer/PeerHome';
import PeerChatPage from './pages/peer/PeerChatPage';
import AssignedStudentsPage from './pages/peer/AssignedStudentsPage';
import FlaggedMessagesPage from './pages/peer/Flaggedmessagespage';
import CounsellorHome from './pages/counsellor/CounsellorHome';
import CounsellorSlotsPage from './pages/counsellor/CounsellorSlotsPage';
import CounsellorBookingsPage from './pages/counsellor/CounsellorBookingsPage';
import CounsellorChatPage from './pages/counsellor/CounsellorChatPage';
import CounsellorEscalationsPage from './pages/counsellor/CounsellorEscalationsPage';
import CounsellorNotesPage from './pages/counsellor/CounsellorNotesPage';
import StudentProfilePage_Counsellor from './pages/counsellor/StudentProfilePage.jsx';
import AdminHome from './pages/admin/AdminHome';
import AdminAnalytics from './pages/admin/AdminAnalytics';
import AdminStudents from './pages/admin/AdminStudents';
import AdminPeers from './pages/admin/AdminPeers';
import AdminCounsellors from './pages/admin/AdminCounsellors';
import AdminEscalations from './pages/admin/AdminEscalations';
import AdminResources from './pages/admin/AdminResources';
import AdminQuestionnaires from './pages/admin/AdminQuestionnaires';
import AdminSystem from './pages/admin/AdminSystem';

// Other
import UnauthorizedPage from './pages/UnauthorizedPage';

// import i18n from './i18n';

export default function App() {
    return (
        <BrowserRouter>
            {/* Toast notifications */}
            <Toaster
                position="top-right"
                toatOptions={{
                    duration: 3000,
                    style: {
                        background: '#1e293b',
                        color: '#f1f5f9',
                        border: '1px solid #334155',
                    },
                }}
            />

            <Routes>
                {/* ─── Public / Guest routes ─── */}
                <Route path="/login" element={<GuestRoute><LoginPage /></GuestRoute>} />
                <Route path="/register" element={<GuestRoute><RegisterPage /></GuestRoute>} />
                <Route path="/unauthorized" element={<UnauthorizedPage />} />

                {/* ─── Student routes (peer can also access since peer IS a student) ─── */}
                <Route path="/student" element={<PrivateRoute allowedRoles={['student', 'peer']}><StudentHome /></PrivateRoute>} />
                <Route path="/student/assessment" element={<PrivateRoute allowedRoles={['student', 'peer']}><AssessmentPage /></PrivateRoute>} />
                <Route path="/student/bookings" element={<PrivateRoute allowedRoles={['student', 'peer']}><BookingPage /></PrivateRoute>} />
                <Route path="/student/chat" element={<PrivateRoute allowedRoles={['student', 'peer']}><StudentChatPage /></PrivateRoute>} />
                <Route path="/student/resources" element={<PrivateRoute allowedRoles={['student', 'peer']}><ResourcesPage /></PrivateRoute>} />
                <Route path="/student/profile" element={<PrivateRoute allowedRoles={['student', 'peer']}><StudentProfilePage /></PrivateRoute>} />
                <Route path="/student/progress" element={<PrivateRoute allowedRoles={['student', 'peer']}><ProgressPage /></PrivateRoute>} />
                <Route path="/student/referrals" element={<PrivateRoute allowedRoles={['student', 'peer']}><ReferralsPage /></PrivateRoute>} />

                {/* ─── Peer routes ─── */}
                <Route path="/peer" element={<PrivateRoute allowedRoles={['peer']}><PeerHome /></PrivateRoute>} />
                <Route path="/peer/sessions" element={<PrivateRoute allowedRoles={['peer']}><PeerChatPage /></PrivateRoute>} />
                <Route path="/peer/students" element={<PrivateRoute allowedRoles={['peer']}><AssignedStudentsPage /></PrivateRoute>} />

                {/* ─── Counsellor routes ─── */}
                <Route path="/counsellor" element={<PrivateRoute allowedRoles={['counsellor']}><CounsellorHome /></PrivateRoute>} />
                <Route path="/counsellor/slots" element={<PrivateRoute allowedRoles={['counsellor']}><CounsellorSlotsPage /></PrivateRoute>} />
                <Route path="/counsellor/bookings" element={<PrivateRoute allowedRoles={['counsellor']}><CounsellorBookingsPage /></PrivateRoute>} />
                <Route path="/counsellor/chats" element={<PrivateRoute allowedRoles={['counsellor']}><CounsellorChatPage /></PrivateRoute>} />
                <Route path="/counsellor/escalations" element={<PrivateRoute allowedRoles={['counsellor']}><CounsellorEscalationsPage /></PrivateRoute>} />
                <Route path="/counsellor/notes" element={<PrivateRoute allowedRoles={['counsellor']}><CounsellorNotesPage /></PrivateRoute>} />
                <Route path="/peer/flagged" element={<PrivateRoute allowedRoles={['peer']}><FlaggedMessagesPage /></PrivateRoute>} />
                <Route path="/counsellor/students/:studentId" element={<PrivateRoute allowedRoles={['counsellor']}><StudentProfilePage_Counsellor /></PrivateRoute>} />
                {/* ─── Admin routes ─── */}
                <Route path="/admin" element={<PrivateRoute allowedRoles={['admin']}><AdminHome /></PrivateRoute>} />
                <Route path="/admin/analytics" element={<PrivateRoute allowedRoles={['admin']}><AdminAnalytics /></PrivateRoute>} />
                <Route path="/admin/students" element={<PrivateRoute allowedRoles={['admin']}><AdminStudents /></PrivateRoute>} />
                <Route path="/admin/peers" element={<PrivateRoute allowedRoles={['admin']}><AdminPeers /></PrivateRoute>} />
                <Route path="/admin/counsellors" element={<PrivateRoute allowedRoles={['admin']}><AdminCounsellors /></PrivateRoute>} />
                <Route path="/admin/escalations" element={<PrivateRoute allowedRoles={['admin']}><AdminEscalations /></PrivateRoute>} />
                <Route path="/admin/resources" element={<PrivateRoute allowedRoles={['admin']}><AdminResources /></PrivateRoute>} />
                <Route path="/admin/questionnaires" element={<PrivateRoute allowedRoles={['admin']}><AdminQuestionnaires /></PrivateRoute>} />
                <Route path="/admin/system" element={<PrivateRoute allowedRoles={['admin']}><AdminSystem /></PrivateRoute>} />

                {/* ─── Default redirect ─── */}
                <Route path="/" element={<Navigate to="/login" replace />} />
                <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
            <GlobalChatbot />
        </BrowserRouter>
    );
}

function GlobalChatbot() {
    const { user } = useAuth();
    // Only show the chatbot widget to students and peers
    if (user && (user.roles?.includes('student') || user.roles?.includes('peer'))) {
        return <ChatbotWidget />;
    }
    return null;
}
