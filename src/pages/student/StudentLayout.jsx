import { useState } from 'react';
import {
  Link as RouterLink,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Avatar from '@mui/material/Avatar';
import IconButton from '@mui/material/IconButton';
import Divider from '@mui/material/Divider';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import LogoutIcon from '@mui/icons-material/Logout';
import DashboardIcon from '@mui/icons-material/Dashboard';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import GroupsIcon from '@mui/icons-material/Groups';
import SettingsIcon from '@mui/icons-material/Settings';
import NotificationsIcon from '@mui/icons-material/Notifications';
import LocalFireDepartmentIcon from '@mui/icons-material/LocalFireDepartment';
import StarsIcon from '@mui/icons-material/Stars';
import VerifiedIcon from '@mui/icons-material/Verified';
import LanguageIcon from '@mui/icons-material/Language';
import RocketLaunchIcon from '@mui/icons-material/RocketLaunch';
import ShoppingBagOutlinedIcon from '@mui/icons-material/ShoppingBagOutlined';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import colors from '../../theme/colors';
import { apiFetch, clearSession, getUser } from '../../lib/api';
import { useEffect } from 'react';

const NAV_ITEMS = [
  { icon: <DashboardIcon />, label: 'Dashboard', to: '/dashboard' },
  { icon: <MenuBookIcon />, label: 'Dersler', to: '/dashboard/lessons' },
  { icon: <GroupsIcon />, label: 'Kulüpler', to: '/dashboard/clubs' },
  { icon: <EmojiEventsIcon />, label: 'Lider Tablosu', to: '/dashboard/leaderboard' },
  { icon: <ShoppingBagOutlinedIcon />, label: 'Mağaza', to: '/dashboard/shop' },
];

export default function StudentLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [anchorEl, setAnchorEl] = useState(null);
  const [stats, setStats] = useState({
    streak: 0,
    xp: 0,
    weeklyAvg: 0,
    hearts: null,
    shopXpBoostUntil: null,
  });
  const user = getUser();
  const profileMenuOpen = Boolean(anchorEl);

  useEffect(() => {
    let cancelled = false;

    function refreshStats() {
      apiFetch('/api/progress/summary')
        .then((s) => {
          if (cancelled) return;
          setStats({
            streak: s.user?.streak || 0,
            xp: s.user?.xp || 0,
            weeklyAvg: s.weekly?.averageScore || 0,
            hearts: s.user?.hearts || null,
            shopXpBoostUntil: s.user?.shopXpBoostUntil || null,
          });
        })
        .catch(() => {});
    }

    refreshStats();
    window.addEventListener('ingapp-hearts-refresh', refreshStats);
    return () => {
      cancelled = true;
      window.removeEventListener('ingapp-hearts-refresh', refreshStats);
    };
  }, [pathname]);

  return (
    <Box
      sx={{
        display: 'flex',
        height: '100vh',
        bgcolor: colors.surface,
        color: colors.onSurface,
        overflow: 'hidden',
      }}
    >
      {/* ─── Sidebar ─── */}
      <Box
        component="aside"
        sx={{
          width: { xs: 80, lg: 260 },
          bgcolor: '#fff',
          borderRight: `1px solid ${colors.outlineVariant}30`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: { xs: 'center', lg: 'stretch' },
          py: 4,
          flexShrink: 0,
        }}
      >
        {/* Logo */}
        <Box
          sx={{ px: 3, mb: 6, display: 'flex', alignItems: 'center', gap: 1.5 }}
        >
          <Box
            sx={{
              width: 40,
              height: 40,
              bgcolor: colors.primary,
              borderRadius: 2.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
            }}
          >
            <LanguageIcon />
          </Box>
          <Typography
            component={RouterLink}
            to="/dashboard"
            sx={{
              fontSize: 18,
              fontWeight: 800,
              color: colors.primary,
              letterSpacing: '-0.03em',
              display: { xs: 'none', lg: 'block' },
              textDecoration: 'none',
            }}
          >
            ENGAPP
          </Typography>
        </Box>

        {/* Nav */}
        <Box
          component="nav"
          sx={{
            flex: 1,
            px: 2,
            display: 'flex',
            flexDirection: 'column',
            gap: 0.5,
          }}
        >
          {NAV_ITEMS.map((item) => {
            const isActive = item.to
              ? item.to === '/dashboard'
                ? pathname === '/dashboard'
                : pathname.startsWith(item.to)
              : false;

            const Component = item.to ? RouterLink : 'div';
            const linkProps = item.to ? { to: item.to } : {};

            return (
              <Box
                key={item.label}
                component={Component}
                {...linkProps}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 2,
                  px: 2,
                  py: 1.5,
                  borderRadius: 2.5,
                  cursor: item.to ? 'pointer' : 'default',
                  fontWeight: isActive ? 700 : 500,
                  bgcolor: isActive ? `${colors.primary}14` : 'transparent',
                  color: isActive ? colors.primary : colors.onSurfaceVariant,
                  opacity: item.to ? 1 : 0.5,
                  textDecoration: 'none',
                  '&:hover': {
                    bgcolor: isActive
                      ? `${colors.primary}14`
                      : item.to
                        ? '#f3f2ff'
                        : 'transparent',
                  },
                  transition: 'all 0.15s',
                }}
              >
                {item.icon}
                <Typography
                  sx={{
                    display: { xs: 'none', lg: 'block' },
                    fontWeight: 'inherit',
                    fontSize: 14,
                  }}
                >
                  {item.label}
                </Typography>
              </Box>
            );
          })}

          <Box
            sx={{ display: { xs: 'none', lg: 'block' }, pt: 5, pb: 1, px: 2 }}
          >
            <Typography
              sx={{
                fontSize: 10,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.12em',
                color: colors.outlineVariant,
              }}
            >
              Ayarlar
            </Typography>
          </Box>
          <Box
            component={RouterLink}
            to="/dashboard/settings"
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              px: 2,
              py: 1.5,
              borderRadius: 2.5,
              cursor: 'pointer',
              textDecoration: 'none',
              fontWeight: pathname.startsWith('/dashboard/settings')
                ? 700
                : 500,
              bgcolor: pathname.startsWith('/dashboard/settings')
                ? `${colors.primary}14`
                : 'transparent',
              color: pathname.startsWith('/dashboard/settings')
                ? colors.primary
                : colors.onSurfaceVariant,
              '&:hover': {
                bgcolor: pathname.startsWith('/dashboard/settings')
                  ? `${colors.primary}14`
                  : '#f3f2ff',
              },
              transition: 'all 0.15s',
            }}
          >
            <SettingsIcon />
            <Typography
              sx={{
                display: { xs: 'none', lg: 'block' },
                fontWeight: 'inherit',
                fontSize: 14,
              }}
            >
              Ayarlar
            </Typography>
          </Box>
        </Box>

        {/* Premium + joker alanı — sade; joker içeriği sonra eklenecek */}
        <Box sx={{ px: 2, mt: 'auto' }}>
          <Paper
            elevation={0}
            sx={{
              p: 2,
              borderRadius: 2,
              display: { xs: 'none', lg: 'flex' },
              flexDirection: 'column',
              gap: 1.25,
              bgcolor: '#fff',
              border: `1px solid ${colors.outlineVariant}55`,
              boxShadow: 'none',
            }}
          >
            <Box>
              <Typography sx={{ fontSize: 12, fontWeight: 700, color: colors.onSurface, mb: 0.25 }}>
                Premium
              </Typography>
              <Typography sx={{ fontSize: 11, color: colors.onSurfaceVariant, lineHeight: 1.35 }}>
                Fiyatları gör, demo ile sayaç dene — ödeme kapalı.
              </Typography>
            </Box>
            <Button
              fullWidth
              component={RouterLink}
              to="/dashboard/premium"
              variant="outlined"
              size="small"
              sx={{
                textTransform: 'none',
                fontWeight: 700,
                fontSize: 12,
                py: 0.75,
                borderColor: `${colors.primary}40`,
              }}
            >
              Premium’a git
            </Button>

            <Divider sx={{ borderColor: `${colors.outlineVariant}66`, opacity: 0.9 }} />
            <Typography sx={{ fontSize: 11, fontWeight: 700, color: colors.onSurface }}>Mağaza</Typography>
            <Typography sx={{ fontSize: 10.5, color: colors.onSurfaceVariant, opacity: 0.9 }}>
              Sınırsız kalp ve XP boost — demo fiyatlarıyla.
            </Typography>
            <Button
              fullWidth
              component={RouterLink}
              to="/dashboard/shop"
              variant="text"
              size="small"
              sx={{ textTransform: 'none', fontWeight: 800, justifyContent: 'flex-start', fontSize: 12, py: 0.25 }}
            >
              Mağazayı aç
            </Button>
          </Paper>

          <Stack sx={{ display: { xs: 'flex', lg: 'none' }, gap: 1, px: 0.5 }}>
            <Stack
              component={RouterLink}
              to="/dashboard/premium"
              direction="row"
              alignItems="center"
              justifyContent="center"
              spacing={0.75}
              sx={{
                py: 1.25,
                px: 1.5,
                borderRadius: 2,
                textDecoration: 'none',
                color: colors.primary,
                border: `1px solid ${colors.outlineVariant}`,
                bgcolor: '#fff',
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              <RocketLaunchIcon sx={{ fontSize: 18 }} />
              <Typography sx={{ fontSize: 12, fontWeight: 700, color: colors.onSurface }}>Premium</Typography>
            </Stack>
            <Stack
              component={RouterLink}
              to="/dashboard/shop"
              direction="row"
              alignItems="center"
              justifyContent="center"
              spacing={0.75}
              sx={{
                py: 1.25,
                px: 1.5,
                borderRadius: 2,
                textDecoration: 'none',
                color: colors.primary,
                border: `1px solid ${colors.outlineVariant}`,
                bgcolor: '#fff',
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              <ShoppingBagOutlinedIcon sx={{ fontSize: 18 }} />
              <Typography sx={{ fontSize: 12, fontWeight: 700, color: colors.onSurface }}>Mağaza</Typography>
            </Stack>
          </Stack>
        </Box>
      </Box>

      {/* ─── Main Area ─── */}
      <Box
        component="main"
        sx={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          height: '100vh',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <Box
          component="header"
          sx={{
            position: 'sticky',
            top: 0,
            zIndex: 40,
            bgcolor: 'rgba(255,255,255,0.6)',
            backdropFilter: 'blur(12px)',
            px: { xs: 3, md: 4 },
            py: 3,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: `1px solid ${colors.outlineVariant}20`,
          }}
        >
          <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
            <Typography
              variant="h5"
              fontWeight={800}
              sx={{ letterSpacing: '-0.02em' }}
            >
              Hoş geldin, {user?.displayName || user?.email?.split('@')[0] || 'Öğrenci'}
            </Typography>
            <Chip size="small" label={`Seviye: ${user?.cefrLevel || 'B1'}`} color="primary" variant="outlined" />
          </Stack>
          <Stack direction="row" spacing={2} alignItems="center">
            <Stack
              direction="row"
              spacing={2}
              alignItems="center"
              sx={{
                display: { xs: 'none', xl: 'flex' },
                px: 3,
                py: 1,
                bgcolor: '#f3f2ff',
                borderRadius: 999,
                border: `1px solid ${colors.outlineVariant}10`,
              }}
            >
              <Stack direction="row" spacing={0.5} alignItems="center">
                <LocalFireDepartmentIcon
                  sx={{ fontSize: 18, color: '#f97316' }}
                />
                <Typography sx={{ fontSize: 13, fontWeight: 700 }}>
                  {stats.streak} Gün
                </Typography>
              </Stack>
              <Divider
                orientation="vertical"
                flexItem
                sx={{ borderColor: `${colors.outlineVariant}30` }}
              />
              <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                <StarsIcon sx={{ fontSize: 18, color: '#3b82f6' }} />
                <Typography sx={{ fontSize: 13, fontWeight: 700 }}>
                  {stats.xp.toLocaleString()} XP
                </Typography>
                {stats.shopXpBoostUntil && (
                  <Chip size="small" label="x2 süresi" color="warning" sx={{ height: 22, fontSize: 10, fontWeight: 800 }} />
                )}
              </Stack>
              <Divider
                orientation="vertical"
                flexItem
                sx={{ borderColor: `${colors.outlineVariant}30` }}
              />
              <Stack direction="row" spacing={0.5} alignItems="center">
                <Typography sx={{ fontSize: 13 }} aria-hidden="true">
                  {stats.hearts?.unlimitedUntil ? "💖" : "❤️"}
                </Typography>
                <Typography sx={{ fontSize: 13, fontWeight: 700 }}>
                  {stats.hearts?.unlimitedUntil ? "∞" : `${stats.hearts?.hearts ?? 0}/${stats.hearts?.maxHearts ?? "—"}`}
                </Typography>
              </Stack>
              <Divider
                orientation="vertical"
                flexItem
                sx={{ borderColor: `${colors.outlineVariant}30` }}
              />
              <Stack direction="row" spacing={0.5} alignItems="center">
                <VerifiedIcon sx={{ fontSize: 18, color: '#22c55e' }} />
                <Typography sx={{ fontSize: 13, fontWeight: 700 }}>
                  %{stats.weeklyAvg}
                </Typography>
              </Stack>
            </Stack>

            <IconButton
              sx={{ color: colors.onSurfaceVariant, position: 'relative' }}
            >
              <NotificationsIcon />
              <Box
                sx={{
                  position: 'absolute',
                  top: 8,
                  right: 8,
                  width: 8,
                  height: 8,
                  bgcolor: '#ef4444',
                  borderRadius: '50%',
                  border: '2px solid #fff',
                }}
              />
            </IconButton>
            <Avatar
              onClick={(e) => setAnchorEl(e.currentTarget)}
              sx={{
                width: 40,
                height: 40,
                bgcolor: colors.primaryContainer,
                color: '#fff',
                fontSize: 16,
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              {(user?.displayName || user?.email || "U")[0].toUpperCase()}
            </Avatar>
            <Menu
              anchorEl={anchorEl}
              open={profileMenuOpen}
              onClose={() => setAnchorEl(null)}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
              slotProps={{
                paper: {
                  sx: {
                    mt: 1,
                    minWidth: 180,
                    borderRadius: 3,
                    boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                  },
                },
              }}
            >
              <MenuItem
                onClick={() => {
                  setAnchorEl(null);
                  clearSession();
                  navigate('/');
                }}
                sx={{
                  gap: 1.5,
                  py: 1.5,
                  fontSize: 14,
                  fontWeight: 600,
                  color: '#ef4444',
                  '&:hover': { bgcolor: '#fef2f2' },
                }}
              >
                <LogoutIcon fontSize="small" />
                Çıkış Yap
              </MenuItem>
            </Menu>
          </Stack>
        </Box>

        {/* Scrollable Content — child routes render here */}
        <Box
          sx={{
            flex: 1,
            overflowY: 'auto',
            p: { xs: 3, md: 4 },
            '&::-webkit-scrollbar': { width: 4 },
            '&::-webkit-scrollbar-thumb': {
              bgcolor: '#e4e8f1',
              borderRadius: 10,
            },
          }}
        >
          <Box
            sx={{
              maxWidth: 1600,
              mx: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <Outlet />

            {/* Footer */}
            <Box
              component="footer"
              sx={{
                pt: 4,
                pb: 6,
                borderTop: `1px solid ${colors.outlineVariant}20`,
                display: 'flex',
                flexDirection: { xs: 'column', md: 'row' },
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 3,
              }}
            >
              <Box>
                <Typography sx={{ fontSize: 14, fontWeight: 900 }}>
                  ENGAPP
                </Typography>
                <Typography
                  sx={{
                    fontSize: 10,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.12em',
                    color: colors.outlineVariant,
                  }}
                >
                  © 2025 ENGAPP
                </Typography>
              </Box>
              <Stack direction="row" spacing={3}>
                {['Gizlilik', 'Koşullar', 'Destek', 'Metot'].map((link) => (
                  <Typography
                    key={link}
                    component="a"
                    href="#"
                    sx={{
                      fontSize: 10,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.12em',
                      color: colors.outlineVariant,
                      textDecoration: 'none',
                      '&:hover': { color: colors.primary },
                      transition: 'color 0.15s',
                    }}
                  >
                    {link}
                  </Typography>
                ))}
              </Stack>
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
