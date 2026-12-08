import { createContext, useState, useEffect, useContext, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { setPlanContext, clearPlanContext } from '../../utils/planFeatures';
import { clearSensitiveToken } from '../../utils/sensitiveDataAuth';
import { setDownloadUserId } from '../../mobile/native/nativeDownload';
import {
  APP_SOFT_REFRESH_EVENT,
  clearHomepageCache,
  fetchEmployeeHomepage,
  patchCachedHomepageUserName,
} from '../../utils/homepageApi';

const DISPLAY_NAME_KEY = 'saffoDisplayName';

function readStoredDisplayName(userId) {
  if (userId == null) return '';
  try {
    const parsed = JSON.parse(localStorage.getItem(DISPLAY_NAME_KEY) || 'null');
    if (!parsed || String(parsed.userId) !== String(userId)) return '';
    return String(parsed.name || '').trim();
  } catch {
    return '';
  }
}

function writeStoredDisplayName(userId, name) {
  if (userId == null) return;
  const trimmed = String(name || '').trim();
  if (!trimmed) return;
  localStorage.setItem(DISPLAY_NAME_KEY, JSON.stringify({ userId, name: trimmed }));
}

async function fetchSavedEmployeeName(token) {
  try {
    const res = await fetch('/api/auth/employee/profile', {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return '';
    const data = await res.json().catch(() => ({}));
    return String(data?.profile?.employee?.name || '').trim();
  } catch {
    return '';
  }
}

const UserContext = createContext();
export const useUser = () => useContext(UserContext);

export const UserProvider = ({ children }) => {
  const [userData, setUserData] = useState({
    user: {},
    employee: {},
    leave_balance: { pl: null, cl: null },
    managers: {},
    punch: {},
    last_leave: null,
    last_payslip: null,
    probation: null,
  });
  const [loadingUser, setLoadingUser] = useState(true);
  const [photoVersion, setPhotoVersion] = useState(0);
  const fetchCoreUserDataRef = useRef(null);
  const navigate = useNavigate();

  const applyHomepageResult = useCallback((result) => {
    if (!result?.success) return;
    setPlanContext(result.plan, result.features);
    const nextUser = result.user || {};
    const storedName = readStoredDisplayName(nextUser.id);
    if (storedName) {
      nextUser.name = storedName;
      nextUser.first_name = storedName;
    }
    if (nextUser.id != null) {
      setDownloadUserId(nextUser.id);
    }
    setUserData({
      user: nextUser,
      employee: result.employee || {},
      leave_balance: result.leave_balance || { pl: 'N/A', cl: 'N/A' },
      managers: result.managers || {},
      plan: result.plan || 'essential',
      plan_label: result.plan_label || '',
      features: result.features || [],
      punch: result.punch || {},
      last_leave: result.last_leave || null,
      last_payslip: result.last_payslip || null,
      probation: result.probation || null,
    });
  }, []);

  const fetchCoreUserData = useCallback(async ({ force = false } = {}) => {
    const token = localStorage.getItem('token');
    if (!token) {
      clearPlanContext();
      clearHomepageCache();
      setLoadingUser(false);
      return null;
    }
    try {
      const result = await fetchEmployeeHomepage({ force, maxAgeMs: force ? 0 : 45_000 });
      if (result?.success) {
        applyHomepageResult(result);
        const savedName = await fetchSavedEmployeeName(token);
        if (savedName) {
          patchCachedHomepageUserName(savedName);
          writeStoredDisplayName(result.user?.id, savedName);
          setUserData((prev) => ({
            ...prev,
            user: { ...prev.user, name: savedName, first_name: savedName },
            employee: { ...prev.employee, name: savedName, first_name: savedName },
          }));
        }
      }
      return result;
    } catch (err) {
      if (err?.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('lastActivityAt');
        clearSensitiveToken();
        clearPlanContext();
        clearHomepageCache();

        alert("Session expired. Please login again.");
        navigate("/", { replace: true });
      }
      console.error('User Context Fetch error:', err);
      return null;
    } finally {
      setLoadingUser(false);
    }
  }, [applyHomepageResult, navigate]);

  fetchCoreUserDataRef.current = fetchCoreUserData;

  const bumpPhotoVersion = useCallback(() => {
    setPhotoVersion((v) => v + 1);
  }, []);

  const updateDisplayName = useCallback((name) => {
    const trimmed = String(name || '').trim();
    if (!trimmed) return;
    patchCachedHomepageUserName(trimmed);
    setUserData((prev) => {
      const userId = prev.user?.id;
      writeStoredDisplayName(userId, trimmed);
      return {
        ...prev,
        user: { ...prev.user, name: trimmed, first_name: trimmed },
        employee: { ...prev.employee, name: trimmed, first_name: trimmed },
      };
    });
  }, []);

  const setUserPhoto = useCallback((photoUrl) => {
    if (!photoUrl) return;
    setUserData((prev) => ({
      ...prev,
      user: { ...prev.user, photo_url: photoUrl },
      employee: { ...prev.employee, photo_url: photoUrl },
    }));
  }, []);

  useEffect(() => {
    fetchCoreUserData({ force: false });
  }, [fetchCoreUserData]);

  useEffect(() => {
    const onSoftRefresh = () => {
      fetchCoreUserDataRef.current?.({ force: true });
    };
    window.addEventListener(APP_SOFT_REFRESH_EVENT, onSoftRefresh);
    return () => window.removeEventListener(APP_SOFT_REFRESH_EVENT, onSoftRefresh);
  }, []);

  const value = {
    userData,
    loadingUser,
    refreshUserData: fetchCoreUserData,
    updateDisplayName,
    applyHomepageResult,
    photoVersion,
    bumpPhotoVersion,
    setUserPhoto,
  };

  return (
    <UserContext.Provider value={value}>
      {children}
    </UserContext.Provider>
  );
};
