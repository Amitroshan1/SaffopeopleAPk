import React, { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { toast } from "react-toastify";
import "./../styling/profile.css";
import { GRADIENT_HEADER_STYLE } from '../utils/gradientStyles';
import {
    initialDataState,
    getProfileSectionCompletion,
    getNegativeEducationMarksError,
    MANDATORY_FORM_FIELDS,
} from '../utils/profileUtils';
import {
    validateDocumentSection,
    INITIAL_DOCUMENT_META,
    DOCUMENT_ERROR_KEYS,
} from '../utils/documentIdentity';
import { useRefreshOnNavigate } from '../../../hooks/useRefreshOnNavigate';
import {
    API_BASE_URL,
    mapProfileFromApi,
    normalizePhotoUrl,
    buildEmployeePayload,
    buildEducationItems,
    buildDocPayload,
    fetchEmployeeProfile,
    fetchPincodeDetails,
    postEmployee,
    postEducationReplace,
    postPreviousCompanies,
    buildPreviousCompanyItems,
    postUploadDocs,
    postUploadPhoto,
} from '../utils/profileApi';
import { useUser } from "../../../components/layout/UserContext";
import { cacheBustPhotoUrl } from "../../../utils/userPhoto";

const isValidEmail = (email) => {
    if (!email || typeof email !== 'string') return false;
    const trimmed = email.trim();
    if (!trimmed) return false;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
};

const NAME_MIN_LEN = 2;
const NAME_MAX_LEN = 100;
const ADDRESS_FIELD_MAX_LEN = 255;
const STREET_MAX_LEN = 400;
const STATE_DISTRICT_MAX_LEN = 100;
const MIN_AGE_YEARS = 18;
const EDU_INST_UNIV_MAX_LEN = 100;

const NAME_PATTERN = /^[A-Za-z][A-Za-z ]*$/;

const validatePersonName = (val, label) => {
    if (!val || typeof val !== 'string') return null;
    const t = val.trim();
    if (t.length < NAME_MIN_LEN) return `${label} must contain at least ${NAME_MIN_LEN} characters.`;
    if (t.length > NAME_MAX_LEN) return `${label} cannot exceed ${NAME_MAX_LEN} characters.`;
    if (!NAME_PATTERN.test(t)) return `${label} can contain only letters and spaces.`;
    return null;
};

const validateFullName = (val) => validatePersonName(val, 'Full Name');

const validateDateOfBirth = (dobStr) => {
    if (!dobStr || typeof dobStr !== 'string') return null;
    const d = new Date(dobStr);
    if (isNaN(d.getTime())) return 'Please enter a valid date.';
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    d.setHours(0, 0, 0, 0);
    if (d > today) return 'Date of Birth cannot be in the future.';
    const age = Math.floor((today - d) / (365.25 * 24 * 60 * 60 * 1000));
    if (age < MIN_AGE_YEARS) return `You must be at least ${MIN_AGE_YEARS} years old.`;
    return null;
};

const MANDATORY_FIELD_LABELS = {
    fullName: 'Full Name',
    fatherName: "Father's Name",
    motherName: "Mother's Name",
    maritalStatus: 'Marital Status',
    personalEmail: 'Personal Email',
    mobile: 'Mobile Number',
    nationality: 'Nationality',
    dateOfBirth: 'Date of Birth',
    gender: 'Gender',
    bloodGroup: 'Blood Group',
    emergency: 'Contact Number',
    designation: 'Designation',
    employeeId: 'Employee ID',
    department: 'Department',
    dateOfJoining: 'Date of Joining',
};

const mandatoryMessage = (key) => `${MANDATORY_FIELD_LABELS[key] || key} is mandatory.`;

const ADDRESS_FIELD_LABELS = {
    street: 'Street Address',
    pincode: 'Pincode',
    city: 'City',
    district: 'District',
    state: 'State',
};

/** Returns an error message for one address field, or null when it is valid. */
const validateAddressField = (field, val) => {
    const label = ADDRESS_FIELD_LABELS[field] || field;
    const t = val == null ? '' : String(val).trim();
    if (t === '') return `${label} is mandatory.`;

    if (field === 'pincode') {
        if (t.length !== 6) return 'Pincode must be 6 digits.';
        if (!/^\d+$/.test(t)) return 'Pincode must be 6 digits only (no decimals).';
        return null;
    }

    const isStreet = field === 'street';
    const maxLen = isStreet ? STREET_MAX_LEN : STATE_DISTRICT_MAX_LEN;
    const minLen = isStreet ? 3 : 2;
    if (t.length > maxLen) return `${label} cannot exceed ${maxLen} characters.`;
    if (t.length < minLen) return `${label} must contain at least ${minLen} characters.`;
    if (!/[a-zA-Z]/.test(t)) return `${label} must contain letters (cannot be numbers only).`;
    if (!isStreet && /\d/.test(t)) return `${label} cannot contain numbers.`;
    if (!/^[a-zA-Z0-9\s,.\-/#()&']+$/.test(t)) return `${label} contains invalid characters.`;
    return null;
};

/** Returns an error message, or null when the number is acceptable (or empty). */
const validatePhoneNumber = (number, countryCode, label) => {
    if (!number) return null;
    const str = String(number);
    if (str.includes('.') || !/^\d*$/.test(str)) return `${label} must contain only digits (no decimals).`;
    if (str.length !== 10) return `${label} must be exactly 10 digits.`;
    if ((countryCode || '+91') === '+91' && !/^[6-9]/.test(str)) {
        return `Please enter a valid ${label.toLowerCase()}.`;
    }
    return null;
};

import {PersonalInfoSection} from './profile/sections/PersonalInfoSection';
import {AddressSection} from './profile/sections/AddressSection';
import {EmploymentBankSection} from './profile/sections/EmploymentBankSection';
import {EducationSection} from './profile/sections/EducationSection';
import {DocumentUploadSection} from './profile/sections/DocumentUploadSection';
import {ProfileViewLayout} from './profile/ProfileViewLayout';

const DEFAULT_AVATAR_URL =
    'data:image/svg+xml,' +
    encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
        '<circle cx="50" cy="50" r="50" fill="#2563eb"/>' +
        '<circle cx="50" cy="38" r="16" fill="#fff"/>' +
        '<path d="M22 82c4-14 16-22 28-22s24 8 28 22" fill="#fff"/></svg>'
    ); 

// --- MODERN FONT STACK DEFINITION ---
const MODERN_FONT_STYLE = {
    fontFamily: 'Inter, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'
};

export const Profile = () => {
    const { refreshUserData, bumpPhotoVersion, setUserPhoto, updateDisplayName } = useUser();
    // Helper for deep cloning the initial data structure
    const getInitialClone = () => JSON.parse(JSON.stringify(initialDataState));
    // --- UI/Control STATES ---
    const [showEditCards, setShowEditCards] = useState(false);
    const [expandedSection, setExpandedSection] = useState(null);
    const [savingSection, setSavingSection] = useState(null);
    const savingSectionRef = useRef(null);
    const [errors, setErrors] = useState({});
    const [currentAvatarUrl, setCurrentAvatarUrl] = useState(DEFAULT_AVATAR_URL);
    const [profileLoading, setProfileLoading] = useState(true);
    const [profileError, setProfileError] = useState(null);
    const [adminId, setAdminId] = useState(null);
    const [hasEmployeeRecord, setHasEmployeeRecord] = useState(false);
    const [pincodeLoading, setPincodeLoading] = useState({ current: false, permanent: false });
    const pincodeLookupSeq = useRef({ current: 0, permanent: 0 });
    // --- SAVED DATA STATE (Initialized with a fresh, deep copy) ---
    const [savedData, setSavedData] = useState(getInitialClone());

    // --- STAGING DATA STATE (Initialized from savedData contents) ---
    const [formData, setFormData] = useState(savedData.formData);
    const [currentAddress, setCurrentAddress] = useState(savedData.currentAddress);
    const [previousEmployment, setPreviousEmployment] = useState(savedData.previousEmployment);
    // Locate your staging states and add this:
    const [educationDetails, setEducationDetails] = useState(() => savedData.educationDetails || [
    { id: Date.now(), qualification: '', institution: '', university: '', fromDate: '', toDate: '', marks: '', certificate: null }
    ]);
    const [permanentAddress, setPermanentAddress] = useState(savedData.permanentAddress);
    const [sameAsCurrent, setSameAsCurrent] = useState(savedData.sameAsCurrent);
    const [files, setFiles] = useState(savedData.files);
    const [documentMeta, setDocumentMeta] = useState(
        savedData.documentMeta || { ...INITIAL_DOCUMENT_META }
    );

    // --- AUTOSAVE STATUS STATES ---
    const [, setSaveStatus] = useState('Ready');
    const [, setLastSavedTime] = useState(null);

    const showToast = useCallback((message, type = 'success') => {
        if (type === 'error') {
            toast.error(message, { autoClose: 5000 });
        } else {
            toast.success(message, { autoClose: 4000 });
        }
    }, []);

    const applyProfileToState = useCallback((p) => {
        const { adminId: aid, saved, avatarUrl, hasEmployeeRecord: hasEmp } = mapProfileFromApi(p);
        setAdminId(aid);
        setHasEmployeeRecord(hasEmp);
        setSavedData(saved);
        const editingCopy = JSON.parse(JSON.stringify(saved));
        setFormData(editingCopy.formData);
        setCurrentAddress(editingCopy.currentAddress);
        setPermanentAddress(editingCopy.permanentAddress);
        setSameAsCurrent(editingCopy.sameAsCurrent);
        setFiles(editingCopy.files);
        setDocumentMeta(editingCopy.documentMeta || { ...INITIAL_DOCUMENT_META });
        setPreviousEmployment(editingCopy.previousEmployment);
        setEducationDetails(editingCopy.educationDetails);
        if (avatarUrl) {
            setCurrentAvatarUrl(cacheBustPhotoUrl(avatarUrl));
        }
    }, []);

    const fetchProfile = useCallback(async (options = {}) => {
        const { silent = false } = options;
        const token = localStorage.getItem('token');
        if (!token) {
            if (!silent) setProfileLoading(false);
            return null;
        }
        try {
            if (!silent) setProfileLoading(true);
            const { ok, status, data } = await fetchEmployeeProfile();
            if (status === 401) {
                if (!silent) {
                    setProfileError('Session expired. Please log in again.');
                }
                if (!silent) setProfileLoading(false);
                return null;
            }
            if (!ok) {
                if (!silent) setProfileError('Failed to load profile.');
                if (!silent) setProfileLoading(false);
                return null;
            }
            if (!data.success || !data.profile) {
                if (!silent) setProfileLoading(false);
                return null;
            }
            applyProfileToState(data.profile);
            if (!silent) setProfileError(null);
            return data.profile;
        } catch (err) {
            if (!silent) setProfileError('Failed to load profile.');
            return null;
        } finally {
            if (!silent) setProfileLoading(false);
        }
    }, [applyProfileToState]);

    // --- Fetch profile when visiting this page ---
    useRefreshOnNavigate(() => {
        fetchProfile();
    });

    // =========================================================
    // 1. VALIDATION AND SAVE LOGIC
    // =========================================================

    // --- VALIDATION LOGIC (Omitted for brevity) ---
    const getMandatoryValidationErrors = useCallback((
        currentFormData,
        currentFiles,
        currentCurrentAddress,
        currentPermanentAddress,
        currentSameAsCurrent,
        currentDocumentMeta
    ) => {
        let newErrors = {};
        let hasMandatoryErrors = false;
        const ADDRESS_MANDATORY_FIELDS = ['street', 'pincode', 'city', 'state', 'district'];

        // 1. FORM FIELD VALIDATION
        MANDATORY_FORM_FIELDS.forEach(key => {
            if (!currentFormData[key] || currentFormData[key].toString().trim() === '' || currentFormData[key] === 'Choose Your Designation') {
                newErrors[key] = mandatoryMessage(key);
                hasMandatoryErrors = true;
            }
        });

        // 1b. FULL NAME VALIDATION (min/max, format)
        const fullNameErr = validateFullName(currentFormData?.fullName);
        if (fullNameErr) { newErrors.fullName = fullNameErr; hasMandatoryErrors = true; }

        // 1c. FATHER NAME VALIDATION (min 2, max length)
        const fatherNameErr = validatePersonName(currentFormData?.fatherName, 'Father Name');
        if (fatherNameErr) { newErrors.fatherName = fatherNameErr; hasMandatoryErrors = true; }

        const motherNameErr = validatePersonName(currentFormData?.motherName, 'Mother Name');
        if (motherNameErr) { newErrors.motherName = motherNameErr; hasMandatoryErrors = true; }

        // 1d. DATE OF BIRTH VALIDATION (no future, min age 18)
        const dobErr = validateDateOfBirth(currentFormData?.dateOfBirth);
        if (dobErr) { newErrors.dateOfBirth = dobErr; hasMandatoryErrors = true; }

        // 1e. EMAIL FORMAT VALIDATION
        const emailVal = currentFormData?.personalEmail;
        if (emailVal && emailVal.toString().trim() !== '') {
            if (!isValidEmail(emailVal)) {
                newErrors.personalEmail = 'Please enter a valid email address.';
                hasMandatoryErrors = true;
            }
        }

        // 1f. MOBILE & EMERGENCY
        const mobileErr = validatePhoneNumber(currentFormData?.mobile, currentFormData?.mobileCountryCode, 'Mobile Number');
        if (mobileErr) { newErrors.mobile = mobileErr; hasMandatoryErrors = true; }
        const emergencyErr = validatePhoneNumber(currentFormData?.emergency, currentFormData?.emergencyCountryCode, 'Contact Number');
        if (emergencyErr) { newErrors.emergency = emergencyErr; hasMandatoryErrors = true; }

        // 2. ADDRESS VALIDATION (including max length)
        const validateAddress = (addr, type) => {
            ADDRESS_MANDATORY_FIELDS.forEach(field => {
                const key = `${type}${field.charAt(0).toUpperCase() + field.slice(1)}`;
                const err = validateAddressField(field, addr[field]);
                if (err) {
                    newErrors[key] = err;
                    hasMandatoryErrors = true;
                }
            });
        };
        validateAddress(currentCurrentAddress, 'current');
        if (!currentSameAsCurrent) {
            validateAddress(currentPermanentAddress, 'permanent');
        }

        // 3. DOCUMENT VALIDATION
        const docErrors = validateDocumentSection(currentFiles || {}, currentDocumentMeta || {});
        Object.assign(newErrors, docErrors);
        if (Object.keys(docErrors).length > 0) {
            hasMandatoryErrors = true;
        }

        return { newErrors, hasMandatoryErrors };
    }, []);

    // --- SAVE LOGIC ---
    const saveCurrentChanges = useCallback(async (finalSave = false) => {
        setSaveStatus('Saving...');
        const { newErrors, hasMandatoryErrors } = getMandatoryValidationErrors(
            formData, files, currentAddress, permanentAddress, sameAsCurrent, documentMeta
        );
        const educationErrors = {};
        (educationDetails || []).forEach((education, index) => {
            const error = getNegativeEducationMarksError(education.marks);
            if (error) educationErrors[`education_${index}_marks`] = error;
        });
        const hasEducationErrors = Object.keys(educationErrors).length > 0;
        setErrors({ ...newErrors, ...educationErrors });

        if (hasMandatoryErrors || hasEducationErrors) {
            if (hasEducationErrors) setExpandedSection('education');
            setSaveStatus('Validation Error');
            showToast('Please fix validation errors before saving.', 'error');
            return false;
        }

        const permAddr = sameAsCurrent ? currentAddress : permanentAddress;

        // Deep-clone so view mode gets a clean copy that won't be mutated
        const eduList = Array.isArray(educationDetails) ? educationDetails : [];
        const newSavedData = {
            formData: JSON.parse(JSON.stringify(formData)),
            currentAddress: JSON.parse(JSON.stringify(currentAddress)),
            permanentAddress: JSON.parse(JSON.stringify(permAddr)),
            sameAsCurrent,
            files: typeof File !== 'undefined' && Object.values(files || {}).some(v => v instanceof File)
                ? { ...files }
                : JSON.parse(JSON.stringify(files || {})),
            documentMeta: JSON.parse(JSON.stringify(documentMeta || INITIAL_DOCUMENT_META)),
            previousEmployment: JSON.parse(JSON.stringify(previousEmployment)),
            educationDetails: eduList.map((e) => ({ ...e })),
        };

        // Force React to commit this state immediately so view mode shows it when we exit edit
        flushSync(() => {
            setSavedData(newSavedData);
            setLastSavedTime(new Date().toLocaleTimeString());
        });

        const runSave = async () => {
            const token = localStorage.getItem('token');
            if (!adminId || !token) {
                setSaveStatus('Ready');
                showToast('Session expired or profile not loaded. Please refresh the page.', 'error');
                return false;
            }
            let successMsg = 'Profile saved successfully.';
            try {
                    const empPayload = buildEmployeePayload({
                        adminId,
                        formData,
                        currentAddress,
                        permanentAddress,
                        sameAsCurrent,
                    });
                    const { ok: empOk, data: empData } = await postEmployee(empPayload);
                    if (!empOk) {
                        const msg = empData.message || 'Failed to save profile';
                        setSaveStatus(msg);
                        showToast(msg, 'error');
                        if (msg.toLowerCase().includes('street')) {
                            setErrors((prev) => ({ ...prev, currentStreet: msg, permanentStreet: msg }));
                        }
                        if (msg.toLowerCase().includes('email')) {
                            setErrors((prev) => ({ ...prev, personalEmail: msg }));
                        }
                        return false;
                    }
                    if (empData?.message?.trim()) successMsg = empData.message.trim();
                    setHasEmployeeRecord(true);

                    const eduItems = buildEducationItems(educationDetails);
                    const { ok: eduOk, data: eduData } = await postEducationReplace(eduItems);
                    if (!eduOk) {
                        showToast(eduData.message || 'Failed to save education.', 'error');
                        return false;
                    }

                    const prevRes = await postPreviousCompanies(
                        buildPreviousCompanyItems(previousEmployment)
                    );
                    if (!prevRes.ok) {
                        showToast(prevRes.data.message || 'Failed to save previous employment.', 'error');
                        return false;
                    }

                    const docPayload = buildDocPayload(adminId, files, documentMeta);
                    const { ok: docOk, data: docData } = await postUploadDocs(docPayload);
                    if (!docOk) {
                        showToast(docData.message || 'Failed to save documents.', 'error');
                        return false;
                    }
            } catch (err) {
                setSaveStatus('Failed to save');
                showToast('Failed to save profile.', 'error');
                return false;
            }
            setSaveStatus('Saved!');
            showToast(successMsg, 'success');
            return true;
        };

        setSaveStatus('Saving...');
        const success = await runSave();
        return success;
    }, [formData, files, documentMeta, currentAddress, permanentAddress, sameAsCurrent, previousEmployment, educationDetails, adminId, getMandatoryValidationErrors, showToast]);

    const SECTION_SAVE_MESSAGES = {
        personal: 'Personal information saved successfully.',
        address: 'Address saved successfully.',
        employment: 'Employment details saved successfully.',
        education: 'Education details saved successfully.',
        documents: 'Documents saved successfully.',
    };

    const SECTION_ERROR_MESSAGES = {
        personal: 'Please fix errors in Personal Information before saving.',
        address: 'Please fix address validation errors before saving.',
        employment: 'Please fix employment details before saving.',
        education: 'Please fix education validation errors before saving.',
        documents: 'Please fix document issues before saving.',
    };

    const saveSectionToBackend = useCallback(async (sectionName) => {
        const token = localStorage.getItem('token');
        if (!token) {
            showToast('Please log in to save your profile.', 'error');
            return false;
        }
        if (!adminId) {
            showToast('Profile not loaded. Please refresh the page and try again.', 'error');
            return false;
        }
        try {
            let successMsg = SECTION_SAVE_MESSAGES[sectionName] || 'Saved successfully.';
            if (['personal', 'address', 'employment'].includes(sectionName)) {
                const empPayload = buildEmployeePayload({
                    adminId,
                    formData,
                    currentAddress,
                    permanentAddress,
                    sameAsCurrent,
                });
                const { ok: empOk, data: errData } = await postEmployee(empPayload);
                if (!empOk) {
                    const msg = errData.message || 'Failed to save. Please check your data and try again.';
                    showToast(msg, 'error');
                    if (msg.toLowerCase().includes('email')) {
                        setErrors((prev) => ({ ...prev, personalEmail: msg }));
                    }
                    if (sectionName === 'address' && msg.toLowerCase().includes('street')) {
                        setErrors((prev) => ({ ...prev, currentStreet: msg, permanentStreet: msg }));
                    }
                    return false;
                }
                if (errData?.message?.trim()) successMsg = errData.message.trim();
                setHasEmployeeRecord(true);
                if (sectionName === 'employment') {
                    const prevRes = await postPreviousCompanies(
                        buildPreviousCompanyItems(previousEmployment)
                    );
                    if (!prevRes.ok) {
                        showToast(prevRes.data.message || 'Failed to save previous employment.', 'error');
                        return false;
                    }
                }
            }
            if (sectionName === 'education') {
                const negativeIndex = (educationDetails || []).findIndex((edu) =>
                    getNegativeEducationMarksError(edu.marks)
                );
                if (negativeIndex >= 0) {
                    const marksMessage = getNegativeEducationMarksError(educationDetails[negativeIndex].marks);
                    setExpandedSection('education');
                    setErrors((prev) => ({
                        ...prev,
                        [`education_${negativeIndex}_marks`]: marksMessage,
                    }));
                    showToast(marksMessage, 'error');
                    return false;
                }
                const items = buildEducationItems(educationDetails);
                const { ok: eduOk, data: eduData } = await postEducationReplace(items);
                if (!eduOk) {
                    showToast(eduData.message || 'Failed to save education.', 'error');
                    return false;
                }
                if (eduData?.message?.trim()) successMsg = eduData.message.trim();
            }
            if (sectionName === 'documents') {
                const docPayload = buildDocPayload(adminId, files, documentMeta);
                const { ok: docOk, data: docData } = await postUploadDocs(docPayload);
                if (!docOk) {
                    showToast(docData.message || 'Failed to save documents.', 'error');
                    return false;
                }
                if (docData?.message?.trim()) successMsg = docData.message.trim();
            }
            showToast(successMsg, 'success');
            if (['personal', 'address', 'employment'].includes(sectionName)) {
                setErrors((prev) => ({ ...prev, personalEmail: '' }));
            }
            return true;
        } catch (err) {
            showToast('Failed to save.', 'error');
            return false;
        }
    }, [adminId, formData, currentAddress, permanentAddress, sameAsCurrent, previousEmployment, educationDetails, files, documentMeta, showToast]);

    // --- AVATAR HANDLER ---
    const handleAvatarChange = async (imageBlob, validationError) => {
        if (!imageBlob) {
            if (validationError) showToast(validationError, 'error');
            return;
        }
        setSaveStatus('Uploading Image...');
        const token = localStorage.getItem('token');
        if (!token) {
            showToast('Please log in again.', 'error');
            setSaveStatus('Ready');
            return;
        }
        try {
            const { ok, data } = await postUploadPhoto(imageBlob);
            if (ok && data.success && data.photo_url) {
                const normalizedUrl = normalizePhotoUrl(data.photo_url);
                setCurrentAvatarUrl(cacheBustPhotoUrl(normalizedUrl));
                setHasEmployeeRecord(true);
                showToast('Profile picture updated successfully.');
                setSaveStatus('Saved!');
                setUserPhoto?.(data.photo_url);
                bumpPhotoVersion?.();
                refreshUserData({ force: true });
                fetchProfile({ silent: true });
            } else {
                showToast(data.message || 'Failed to upload photo.', 'error');
                setSaveStatus('Ready');
            }
        } catch (err) {
            console.error('Photo upload error:', err);
            showToast('Failed to upload photo.', 'error');
            setSaveStatus('Ready');
        }
    };

    // =========================================================
    // 2. MEMOIZED DATA COMPARISON & PROGRESS (Omitted for brevity)
    // =========================================================


    const sectionCompletion = useMemo(
        () =>
            getProfileSectionCompletion(
                showEditCards ? formData : savedData.formData,
                showEditCards ? currentAddress : savedData.currentAddress,
                showEditCards ? permanentAddress : savedData.permanentAddress,
                showEditCards ? sameAsCurrent : savedData.sameAsCurrent,
                showEditCards ? files : savedData.files,
                showEditCards ? previousEmployment : savedData.previousEmployment,
                showEditCards ? educationDetails : savedData.educationDetails || [],
                showEditCards ? documentMeta : savedData.documentMeta
            ),
        [
            showEditCards,
            formData,
            currentAddress,
            permanentAddress,
            sameAsCurrent,
            files,
            documentMeta,
            previousEmployment,
            educationDetails,
            savedData,
        ]
    );

    const profileProgress = sectionCompletion.totalPercent;


    // =========================================================
    // 3. MAIN   (Omitted for brevity)
    // =========================================================

    const handleAccordionToggle = (sectionName) => { setExpandedSection(expandedSection === sectionName ? null : sectionName); };

    const enterEditMode = useCallback((openSection = 'personal') => {
        const snapshot = JSON.parse(JSON.stringify(savedData));
        setFormData(snapshot.formData);
        setCurrentAddress(snapshot.currentAddress);
        setPermanentAddress(snapshot.permanentAddress);
        setSameAsCurrent(snapshot.sameAsCurrent);
        setFiles(snapshot.files);
        setDocumentMeta(snapshot.documentMeta || { ...INITIAL_DOCUMENT_META });
        setPreviousEmployment(snapshot.previousEmployment);
        setEducationDetails(
            snapshot.educationDetails?.length
                ? snapshot.educationDetails
                : [
                      {
                          id: Date.now(),
                          qualification: '',
                          institution: '',
                          university: '',
                          fromDate: '',
                          toDate: '',
                          marks: '',
                          certificate: null,
                      },
                  ]
        );
        setShowEditCards(true);
        setExpandedSection(openSection);
        setErrors({});
        setSaveStatus('Ready');
    }, [savedData]);

    const handleEditToggle = () => enterEditMode('personal');

    const handleGoToSection = useCallback(
        (editKey) => {
            enterEditMode(editKey || 'personal');
        },
        [enterEditMode]
    );

    const exitEditMode = useCallback(() => {
        setShowEditCards(false);
        setExpandedSection(null);
        setErrors({});
        setSaveStatus('Ready');
    }, []);

    const hasNoChanges = useCallback(() => {
        const s = savedData;
        const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
        if (!eq(formData, s.formData) || !eq(currentAddress, s.currentAddress) || sameAsCurrent !== s.sameAsCurrent) return false;
        const perm = sameAsCurrent ? currentAddress : permanentAddress;
        if (!eq(perm, s.permanentAddress)) return false;
        if (!eq(previousEmployment, s.previousEmployment) || !eq(educationDetails, s.educationDetails)) return false;
        if (!eq(documentMeta, s.documentMeta || INITIAL_DOCUMENT_META)) return false;
        const fileKeys = Object.keys(files || {});
        const savedKeys = Object.keys(s.files || {});
        if (fileKeys.length !== savedKeys.length) return false;
        for (const k of fileKeys) {
            const f = files[k], sf = s.files[k];
            const fStr = typeof f === 'string' ? f : (f?.name ?? '');
            const sfStr = typeof sf === 'string' ? sf : (sf?.name ?? '');
            if (fStr !== sfStr) return false;
        }
        return true;
    }, [formData, currentAddress, permanentAddress, sameAsCurrent, previousEmployment, educationDetails, files, documentMeta, savedData]);

    const handleDoneEditing = useCallback(async () => {
        try {
            if (hasNoChanges()) {
                showToast('No changes to save.', 'success');
                exitEditMode();
                return;
            }
            const success = await saveCurrentChanges(true);
            if (success) {
                setTimeout(exitEditMode, 350);
            }
        } catch (err) {
            console.error('Done editing failed:', err);
            showToast('Something went wrong. Please try again.', 'error');
        }
    }, [saveCurrentChanges, showToast, hasNoChanges, exitEditMode]);

    const handleUndoChanges = () => {
        const savedClone = JSON.parse(JSON.stringify(savedData));
        setFormData(savedClone.formData);
        setCurrentAddress(savedClone.currentAddress);
        setPermanentAddress(savedClone.permanentAddress);
        setSameAsCurrent(savedClone.sameAsCurrent);
        setFiles(savedClone.files);
        setDocumentMeta(savedClone.documentMeta || { ...INITIAL_DOCUMENT_META });
        setPreviousEmployment(savedClone.previousEmployment);
        setEducationDetails(Array.isArray(savedClone.educationDetails) && savedClone.educationDetails.length > 0
            ? savedClone.educationDetails
            : [{ id: Date.now(), qualification: '', institution: '', university: '', fromDate: '', toDate: '', marks: '', certificate: null }]);
        setErrors({});
        setSaveStatus('Ready');
        setShowEditCards(false);
        setExpandedSection(null);
    };

    const handleFormChange = (e) => {
        const target = e?.target ?? e;
        const name = target?.name;
        if (!name) return;
        let value = target?.value ?? '';
        if (['previousCompanyName', 'previousDesignation', 'dateOfLeaving', 'experienceYears'].includes(name)) {
            return;
        }
        if (name === 'mobile' || name === 'emergency') {
            value = String(value).replace(/\D/g, '').slice(0, 10);
        }
        if (name === 'fullName' || name === 'fatherName' || name === 'motherName') {
            value = String(value).replace(/[^A-Za-z ]/g, '').replace(/^ +/, '').slice(0, NAME_MAX_LEN);
        }
        setFormData((prev) => ({ ...prev, [name]: value }));
        setErrors((prev) => ({ ...prev, [name]: '' }));
    };

    const handleFileChange = (name, fileData) => {
        setFiles(prev => ({ ...prev, [name]: fileData }));
        setErrors(prev => ({ ...prev, [name]: '' }));
    };

    const handleDocumentMetaChange = (name, value) => {
        setDocumentMeta((prev) => ({ ...prev, [name]: value }));
        setErrors((prev) => ({ ...prev, [name]: '' }));
    };

    const runPincodeLookup = useCallback(
        async (addressType, pin) => {
            const seq = ++pincodeLookupSeq.current[addressType];
            setPincodeLoading((prev) => ({ ...prev, [addressType]: true }));
            const result = await fetchPincodeDetails(pin);
            if (pincodeLookupSeq.current[addressType] !== seq) return;

            setPincodeLoading((prev) => ({ ...prev, [addressType]: false }));

            if (!result.ok) {
                if (result.message) {
                    showToast(result.message, 'error');
                }
                return;
            }

            const { city, district, state } = result.details;
            const isCurrent = addressType === 'current';
            const setter = isCurrent ? setCurrentAddress : setPermanentAddress;
            setter((prev) => ({
                ...prev,
                pincode: pin,
                city: city || prev.city,
                district: district || prev.district,
                state: state || prev.state,
            }));
            if (isCurrent && sameAsCurrent) {
                setPermanentAddress((prev) => ({
                    ...prev,
                    pincode: pin,
                    city: city || prev.city,
                    district: district || prev.district,
                    state: state || prev.state,
                }));
            }
            setErrors((prev) => ({
                ...prev,
                [`${addressType}Pincode`]: '',
                [`${addressType}City`]: '',
                [`${addressType}State`]: '',
                [`${addressType}District`]: '',
            }));
        },
        [sameAsCurrent, showToast]
    );

    const handlePincodeBlur = useCallback(
        (addressType) => {
            const addr = addressType === 'current' ? currentAddress : permanentAddress;
            const pin = String(addr?.pincode || '').replace(/\D/g, '');
            if (pin.length === 6 && (!addr.city?.trim() || !addr.state?.trim())) {
                runPincodeLookup(addressType, pin);
            }
        },
        [currentAddress, permanentAddress, runPincodeLookup]
    );

    const handleAddressChange = (addressType, e) => {
        const { name, value } = e.target;
        const isCurrent = addressType === 'current';
        const setter = isCurrent ? setCurrentAddress : setPermanentAddress;
        const errorKey = `${addressType}${name.charAt(0).toUpperCase() + name.slice(1)}`;
        let finalValue = value;
        if (name === 'pincode') {
            const parts = String(value).split('.');
            finalValue = (parts[0] || '').replace(/\D/g, '').slice(0, 6);
        } else if (name === 'street') {
            finalValue = String(value || '').slice(0, STREET_MAX_LEN);
        } else if (['city', 'district', 'state'].includes(name)) {
            finalValue = String(value || '').slice(0, STATE_DISTRICT_MAX_LEN);
        }
        setter((prev) => ({ ...prev, [name]: finalValue }));
        if (isCurrent && sameAsCurrent) {
            setPermanentAddress((prev) => ({ ...prev, [name]: finalValue }));
        }
        if (name === 'pincode') {
            if (finalValue.length < 6) {
                pincodeLookupSeq.current[addressType] += 1;
                setPincodeLoading((prev) => ({ ...prev, [addressType]: false }));
            } else if (finalValue.length === 6) {
                runPincodeLookup(addressType, finalValue);
            }
        }
        setErrors((prev) => ({ ...prev, [errorKey]: '' }));
    };

    const handleSameAsCurrentToggle = () => {
        setSameAsCurrent(prev => {
            const newState = !prev;
            if (newState) {
                setPermanentAddress(JSON.parse(JSON.stringify(currentAddress)));
            } else {
                setPermanentAddress({ street: '', city: '', state: '', district: '', pincode: '' });
            }
            return newState;
        });
    };

    const handlePreviousEmploymentChange = (index, name, value) => {
        let finalValue = value;
        const today = (() => {
            const d = new Date();
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        })();

        if ((name === 'dateOfLeaving' || name === 'dateOfJoining') && finalValue) {
            if (String(finalValue) > today) {
                const label = name === 'dateOfJoining' ? 'Date of Joining' : 'Date of Leaving';
                setErrors((prev) => ({
                    ...prev,
                    [`${name}_${index}`]: `${label} cannot be a future date.`,
                }));
                return;
            }
        }

        setPreviousEmployment((prev) => {
            const current = prev[index] || {};
            const nextRow = { ...current, [name]: finalValue };
            const join = nextRow.dateOfJoining ? String(nextRow.dateOfJoining).split('T')[0] : '';
            const leave = nextRow.dateOfLeaving ? String(nextRow.dateOfLeaving).split('T')[0] : '';
            if (join && leave && join > leave) {
                queueMicrotask(() => {
                    setErrors((prevErrors) => ({
                        ...prevErrors,
                        [`dateOfJoining_${index}`]: 'Date of Joining cannot be after Date of Leaving.',
                    }));
                });
                return prev;
            }
            const newArray = [...prev];
            newArray[index] = nextRow;
            return newArray;
        });

        if (name === 'dateOfLeaving' || name === 'dateOfJoining') {
            setErrors((prev) => ({
                ...prev,
                [`dateOfLeaving_${index}`]: '',
                [`dateOfJoining_${index}`]: '',
            }));
        }
    };

    const handleAddPreviousEmployment = () => {
        setPreviousEmployment(prev => [
            ...prev,
            { companyName: '', designation: '', dateOfJoining: '', dateOfLeaving: '', experienceYears: '' }
        ]);
    };

    const handleRemovePreviousEmployment = (indexToRemove) => {
        setPreviousEmployment(prev => prev.filter((_, index) => index !== indexToRemove));
    };

    const handleEducationChange = (index, name, value) => {
        let finalValue = value;
        if (name === 'marks') {
            finalValue = String(value ?? '').replace(/[−–—]/g, '-');
            setErrors((prev) => ({
                ...prev,
                [`education_${index}_marks`]: getNegativeEducationMarksError(finalValue),
            }));
        }
        if (name === 'institution' || name === 'university') {
            finalValue = String(value || '').slice(0, EDU_INST_UNIV_MAX_LEN);
        }
        setEducationDetails(prev => {
            const newArray = [...prev];
            newArray[index] = { ...newArray[index], [name]: finalValue };
            return newArray;
        });
    };

    const handleAddEducation = () => {
        const newEntry = {
            id: Date.now(),
            qualification: '',
            institution: '',
            university: '',
            fromDate: '',
            toDate: '',
            marks: '',
            certificate: null
        };
        setEducationDetails(prev => [...prev, newEntry]);
    };

    const handleRemoveEducation = (index) => {
        setEducationDetails(prev => prev.filter((_, i) => i !== index));
    };

    // =========================================================
    // 4. PER-SECTION SAVE & UNDO HANDLERS
    // =========================================================

    const PERSONAL_KEYS = [
        'fullName',
        'fatherName',
        'motherName',
        'maritalStatus',
        'personalEmail',
        'mobile',
        'mobileCountryCode',
        'nationality',
        'dateOfBirth',
        'gender',
        'bloodGroup',
        'emergency',
        'emergencyCountryCode',
    ];

    const EMPLOYMENT_KEYS = [];

    const validatePersonalSection = () => {
        const sectionErrors = {};
        let hasErrors = false;
        const required = [
            'fullName',
            'fatherName',
            'motherName',
            'maritalStatus',
            'personalEmail',
            'mobile',
            'nationality',
            'dateOfBirth',
            'gender',
            'bloodGroup',
            'emergency'
        ];

        required.forEach(key => {
            if (!formData[key] || formData[key].toString().trim() === '') {
                sectionErrors[key] = mandatoryMessage(key);
                hasErrors = true;
            }
        });

        const fullNameErr = validateFullName(formData?.fullName);
        if (fullNameErr) { sectionErrors.fullName = fullNameErr; hasErrors = true; }

        const fatherNameErr = validatePersonName(formData?.fatherName, 'Father Name');
        if (fatherNameErr) { sectionErrors.fatherName = fatherNameErr; hasErrors = true; }

        const motherNameErr = validatePersonName(formData?.motherName, 'Mother Name');
        if (motherNameErr) { sectionErrors.motherName = motherNameErr; hasErrors = true; }

        const dobErr = validateDateOfBirth(formData?.dateOfBirth);
        if (dobErr) { sectionErrors.dateOfBirth = dobErr; hasErrors = true; }

        const emailVal = formData?.personalEmail;
        if (emailVal && emailVal.toString().trim() !== '') {
            if (!isValidEmail(emailVal)) {
                sectionErrors.personalEmail = 'Please enter a valid email address.';
                hasErrors = true;
            }
        }

        const mobileErr = validatePhoneNumber(formData.mobile, formData.mobileCountryCode, 'Mobile Number');
        if (mobileErr) { sectionErrors.mobile = mobileErr; hasErrors = true; }

        const emergencyErr = validatePhoneNumber(formData.emergency, formData.emergencyCountryCode, 'Contact Number');
        if (emergencyErr) { sectionErrors.emergency = emergencyErr; hasErrors = true; }

        setErrors(prev => ({ ...prev, ...sectionErrors }));
        return !hasErrors;
    };

    const validateAddressSection = () => {
        const sectionErrors = {};
        let hasErrors = false;
        const ADDRESS_MANDATORY_FIELDS = ['street', 'pincode', 'city', 'state', 'district'];

        const validateAddress = (addr, type) => {
            ADDRESS_MANDATORY_FIELDS.forEach(field => {
                const key = `${type}${field.charAt(0).toUpperCase() + field.slice(1)}`;
                const err = validateAddressField(field, addr[field]);
                if (err) {
                    sectionErrors[key] = err;
                    hasErrors = true;
                }
            });
        };

        validateAddress(currentAddress, 'current');
        if (!sameAsCurrent) {
            validateAddress(permanentAddress, 'permanent');
        }

        setErrors(prev => ({ ...prev, ...sectionErrors }));
        return !hasErrors;
    };

    const validateEmploymentSection = () => {
        const sectionErrors = {};
        let hasErrors = false;
        const required = EMPLOYMENT_KEYS;

        required.forEach(key => {
            if (!formData[key] || formData[key].toString().trim() === '') {
                sectionErrors[key] = `${key} is mandatory.`;
                hasErrors = true;
            }
        });

        const today = (() => {
            const d = new Date();
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        })();

        (previousEmployment || []).forEach((row, index) => {
            const joining = row?.dateOfJoining ? String(row.dateOfJoining).split('T')[0] : '';
            const leaving = row?.dateOfLeaving ? String(row.dateOfLeaving).split('T')[0] : '';
            if (joining && joining > today) {
                sectionErrors[`dateOfJoining_${index}`] = 'Date of Joining cannot be a future date.';
                hasErrors = true;
            }
            if (leaving && leaving > today) {
                sectionErrors[`dateOfLeaving_${index}`] = 'Date of Leaving cannot be a future date.';
                hasErrors = true;
            }
            if (joining && leaving && joining > leaving) {
                sectionErrors[`dateOfJoining_${index}`] = 'Date of Joining cannot be after Date of Leaving.';
                hasErrors = true;
            }
        });

        setErrors((prev) => {
            const next = { ...prev };
            (previousEmployment || []).forEach((_, index) => {
                delete next[`dateOfLeaving_${index}`];
                delete next[`dateOfJoining_${index}`];
            });
            return { ...next, ...sectionErrors };
        });
        return !hasErrors;
    };

    const validateDocumentsSection = () => {
        const sectionErrors = validateDocumentSection(files, documentMeta);
        setErrors((prev) => {
            const next = { ...prev };
            DOCUMENT_ERROR_KEYS.forEach((key) => delete next[key]);
            return { ...next, ...sectionErrors };
        });
        return sectionErrors;
    };

    const validateEducationSection = () => {
        const sectionErrors = {};
        let hasErrors = false;

        educationDetails.forEach((edu, index) => {
            const base = `education_${index}_`;
            const qual = (edu.qualification || '').toString().trim();
            const inst = (edu.institution || '').toString().trim();
            const univ = (edu.university || '').toString().trim();
            if (!qual) {
                sectionErrors[`${base}qualification`] = 'Qualification is required.';
                hasErrors = true;
            }
            if (!inst) {
                sectionErrors[`${base}institution`] = 'Institution Name is required.';
                hasErrors = true;
            } else if (inst.length > EDU_INST_UNIV_MAX_LEN) {
                sectionErrors[`${base}institution`] = `Institution Name cannot exceed ${EDU_INST_UNIV_MAX_LEN} characters.`;
                hasErrors = true;
            }
            if (!univ) {
                sectionErrors[`${base}university`] = 'University / Board is required.';
                hasErrors = true;
            } else if (univ.length > EDU_INST_UNIV_MAX_LEN) {
                sectionErrors[`${base}university`] = `University / Board cannot exceed ${EDU_INST_UNIV_MAX_LEN} characters.`;
                hasErrors = true;
            }
            const fromStr = (edu.fromDate || '').toString().trim();
            const toStr = (edu.toDate || '').toString().trim();
            if (!fromStr) {
                sectionErrors[`${base}fromDate`] = 'From date is required.';
                hasErrors = true;
            }
            if (!toStr) {
                sectionErrors[`${base}toDate`] = 'To date is required.';
                hasErrors = true;
            }
            if (fromStr && toStr) {
                const fromD = new Date(fromStr);
                const toD = new Date(toStr);
                if (!isNaN(fromD.getTime()) && !isNaN(toD.getTime()) && fromD > toD) {
                    sectionErrors[`${base}fromDate`] = 'From date cannot be greater than To date.';
                    hasErrors = true;
                }
            }
            const marksStr = (edu.marks ?? '').toString().trim();
            const negativeMarksError = getNegativeEducationMarksError(marksStr);
            if (!marksStr) {
                sectionErrors[`${base}marks`] = 'Marks Percentage / CGPA is required.';
                hasErrors = true;
            } else if (negativeMarksError) {
                sectionErrors[`${base}marks`] = negativeMarksError;
                hasErrors = true;
            }
        });

        setErrors(prev => {
            const next = { ...prev };
            Object.keys(next).forEach(k => { if (k.startsWith('education_')) delete next[k]; });
            return { ...next, ...sectionErrors };
        });
        if (hasErrors) {
            showToast('Please fix validation errors in education fields.', 'error');
        }
        return !hasErrors;
    };

    const applySectionSavedState = useCallback((sectionName) => {
        switch (sectionName) {
            case 'personal':
                setSavedData((prev) => ({
                    ...prev,
                    formData: {
                        ...prev.formData,
                        ...PERSONAL_KEYS.reduce((acc, key) => {
                            acc[key] = formData[key];
                            return acc;
                        }, {}),
                    },
                }));
                setErrors((prev) => ({ ...prev, designation: '' }));
                break;
            case 'address':
                setSavedData((prev) => ({
                    ...prev,
                    currentAddress: JSON.parse(JSON.stringify(currentAddress)),
                    permanentAddress: JSON.parse(JSON.stringify(permanentAddress)),
                    sameAsCurrent,
                }));
                break;
            case 'employment':
                setSavedData((prev) => ({
                    ...prev,
                    formData: {
                        ...prev.formData,
                        designation: formData.designation,
                    },
                    previousEmployment: JSON.parse(JSON.stringify(previousEmployment)),
                }));
                break;
            case 'documents':
                setSavedData((prev) => ({
                    ...prev,
                    files: JSON.parse(JSON.stringify(files)),
                    documentMeta: JSON.parse(JSON.stringify(documentMeta)),
                }));
                break;
            case 'education':
                setSavedData((prev) => ({
                    ...prev,
                    educationDetails: JSON.parse(JSON.stringify(educationDetails)),
                }));
                break;
            default:
                break;
        }
    }, [formData, currentAddress, permanentAddress, sameAsCurrent, previousEmployment, files, documentMeta, educationDetails]);

    const handleSectionSave = async (sectionName) => {
        if (savingSectionRef.current) return false;
        let isValid = true;
        let documentSaveErrors = null;

        switch (sectionName) {
            case 'personal':
                isValid = validatePersonalSection();
                break;
            case 'address':
                isValid = validateAddressSection();
                break;
            case 'employment':
                isValid = validateEmploymentSection();
                break;
            case 'documents': {
                documentSaveErrors = validateDocumentsSection();
                isValid = Object.keys(documentSaveErrors).length === 0;
                if (!isValid) setExpandedSection('documents');
                break;
            }
            case 'education':
                isValid = validateEducationSection();
                if (!isValid) setExpandedSection('education');
                break;
            default:
                break;
        }

        if (!isValid) {
            let msg = SECTION_ERROR_MESSAGES[sectionName] || 'Please fix validation errors before saving.';
            if (sectionName === 'documents' && documentSaveErrors) {
                const messages = DOCUMENT_ERROR_KEYS
                    .filter((key) => documentSaveErrors[key])
                    .map((key) => documentSaveErrors[key]);
                if (messages.length > 0) {
                    msg = messages.length === 1
                        ? messages[0]
                        : `${messages[0]} (+${messages.length - 1} more — see list below)`;
                }
            }
            showToast(msg, 'error');
            return false;
        }

        savingSectionRef.current = sectionName;
        setSavingSection(sectionName);
        const loadingId = toast.loading('Saving…');
        try {
            const ok = await saveSectionToBackend(sectionName);
            if (ok) {
                applySectionSavedState(sectionName);
                if (sectionName === 'personal') {
                    updateDisplayName(formData.fullName);
                    await refreshUserData({ force: true });
                    updateDisplayName(formData.fullName);
                }
                if (sectionName === 'employment') {
                    await fetchProfile({ silent: true });
                }
            }
            return ok;
        } finally {
            toast.dismiss(loadingId);
            savingSectionRef.current = null;
            setSavingSection(null);
        }
    };

    const handleSectionUndo = (sectionName) => {
        const savedClone = JSON.parse(JSON.stringify(savedData));
        const clearPrefixedErrors = (prefixes) => {
            setErrors((prev) => {
                const next = { ...prev };
                Object.keys(next).forEach((key) => {
                    if (prefixes.some((prefix) => key === prefix || key.startsWith(prefix))) {
                        delete next[key];
                    }
                });
                return next;
            });
        };

        switch (sectionName) {
            case 'personal':
                setFormData(prev => ({
                    ...prev,
                    ...PERSONAL_KEYS.reduce((acc, key) => {
                        acc[key] = savedClone.formData[key];
                        return acc;
                    }, {})
                }));
                clearPrefixedErrors(PERSONAL_KEYS);
                break;
            case 'address':
                setCurrentAddress(savedClone.currentAddress);
                setPermanentAddress(savedClone.permanentAddress);
                setSameAsCurrent(savedClone.sameAsCurrent);
                clearPrefixedErrors(['current', 'permanent']);
                break;
            case 'employment':
                setFormData(prev => ({
                    ...prev,
                    ...EMPLOYMENT_KEYS.reduce((acc, key) => {
                        acc[key] = savedClone.formData[key];
                        return acc;
                    }, {})
                }));
                setPreviousEmployment(savedClone.previousEmployment);
                clearPrefixedErrors(['designation', 'dateOfJoining_', 'dateOfLeaving_', 'companyName_', 'experienceYears_']);
                break;
            case 'documents':
                setFiles(savedClone.files);
                setDocumentMeta(savedClone.documentMeta || { ...INITIAL_DOCUMENT_META });
                setErrors((prev) => {
                    const next = { ...prev };
                    Object.keys(next).forEach((key) => {
                        if (!key.startsWith('education_') && !PERSONAL_KEYS.includes(key)) delete next[key];
                    });
                    return next;
                });
                break;
            case 'education':
                setEducationDetails(savedClone.educationDetails?.length
                    ? savedClone.educationDetails
                    : [{ id: Date.now(), qualification: '', institution: '', university: '', fromDate: '', toDate: '', marks: '', certificate: null }]);
                clearPrefixedErrors(['education_']);
                break;
            default:
                break;
        }
    };

    // --- Render Data and Mode Setup ---
    const dataToDisplay = showEditCards
        ? {
            formData,
            previousEmployment,
            currentAddress,
            permanentAddress,
            sameAsCurrent,
            files,
            documentMeta,
            educationDetails: educationDetails || [],
        }
        : { ...savedData, educationDetails: savedData.educationDetails || [] };
    const mode = showEditCards ? 'edit' : 'view';

    if (profileLoading) {
        return (
            <div className="profile-page-container" style={{ ...MODERN_FONT_STYLE, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f4f6f9' }}>
                <p>Loading profile...</p>
            </div>
        );
    }
    if (profileError) {
        return (
            <div className="profile-page-container" style={{ ...MODERN_FONT_STYLE, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12, backgroundColor: '#f4f6f9' }}>
                <p style={{ color: '#b91c1c' }}>{profileError}</p>
            </div>
        );
    }

    if (!showEditCards) {
        // --- VIEW MODE RENDER (ProfileViewLayout) ---
        return (
            <div className="profile-page-container" style={MODERN_FONT_STYLE}>
                <div className="profile-page-inner">
                <ProfileViewLayout
                    data={dataToDisplay}
                    profileProgress={profileProgress}
                    sectionCompletion={sectionCompletion}
                    avatarUrl={currentAvatarUrl}
                    onImageChange={handleAvatarChange}
                    onEditToggle={handleEditToggle}
                    onGoToSection={handleGoToSection}
                />
                </div>
            </div>
        );
    }

    // --- EDIT MODE RENDER (Accordion Layout) ---
    return (
        <div className="profile-page-container profile-page-container--edit" style={MODERN_FONT_STYLE}>
            <div className="profile-page-inner profile-page-inner--edit">
            <header className="profile-edit-toolbar">
                <h2 className="profile-edit-toolbar__title">
                    <span style={GRADIENT_HEADER_STYLE}>Edit profile</span>
                </h2>
                <div className="profile-edit-toolbar__actions">
                    <button
                        type="button"
                        className="profile-edit-btn profile-edit-btn--close"
                        onClick={exitEditMode}
                    >
                        Close
                    </button>
                </div>
            </header>

            <div className="profile-edit-accordion-list">
                <PersonalInfoSection
                    data={dataToDisplay.formData}
                    mode={mode}
                    isExpanded={expandedSection === 'personal'}
                    onToggle={() => handleAccordionToggle('personal')}
                    onChange={handleFormChange}
                    onSave={() => handleSectionSave('personal')}
                    onUndo={() => handleSectionUndo('personal')}
                    isSaving={savingSection === 'personal'}
                    errors={errors}
                />
                
                <AddressSection
                    currentAddress={dataToDisplay.currentAddress}
                    permanentAddress={dataToDisplay.permanentAddress}
                    sameAsCurrent={dataToDisplay.sameAsCurrent}
                    pincodeLoading={pincodeLoading}
                    mode={mode}
                    isExpanded={expandedSection === 'address'}
                    onToggle={() => handleAccordionToggle('address')}
                    onAddressChange={handleAddressChange}
                    onPincodeBlur={handlePincodeBlur}
                    onSameAsCurrentToggle={handleSameAsCurrentToggle}
                    onSave={() => handleSectionSave('address')}
                    onUndo={() => handleSectionUndo('address')}
                    isSaving={savingSection === 'address'}
                    errors={errors}
                />
                {/* ... (Other sections omitted for brevity) ... */}
                <EmploymentBankSection
                    data={dataToDisplay.formData}
                    prevEmpData={dataToDisplay.previousEmployment}
                    mode={mode}
                    isExpanded={expandedSection === 'employment'}
                    onToggle={() => handleAccordionToggle('employment')}
                    onFormChange={handleFormChange}
                    onPrevEmpChange={handlePreviousEmploymentChange}
                    onAddPrevEmp={handleAddPreviousEmployment}
                    onRemovePrevEmp={handleRemovePreviousEmployment}
                    onSave={() => handleSectionSave('employment')}
                    onUndo={() => handleSectionUndo('employment')}
                    isSaving={savingSection === 'employment'}
                    errors={errors}
                />
                {/* 🛑 4th: Insert EducationSection here */}
                <EducationSection
                    educationData={educationDetails}
                    mode={mode}
                    isExpanded={expandedSection === 'education'}
                    onToggle={() => handleAccordionToggle('education')}
                    onChange={handleEducationChange}
                    onAdd={handleAddEducation}
                    onRemove={handleRemoveEducation}
                    onSave={() => handleSectionSave('education')}
                    onUndo={() => handleSectionUndo('education')}
                    isSaving={savingSection === 'education'}
                    adminId={adminId}
                    uploadProfileFileUrl={`${API_BASE_URL}/upload-profile-file`}
                    errors={errors}
                />
                <DocumentUploadSection
                    files={dataToDisplay.files}
                    documentMeta={dataToDisplay.documentMeta}
                    mode={mode}
                    isExpanded={expandedSection === 'documents'}
                    onToggle={() => handleAccordionToggle('documents')}
                    onFileChange={handleFileChange}
                    onMetaChange={handleDocumentMetaChange}
                    onSave={() => handleSectionSave('documents')}
                    onUndo={() => handleSectionUndo('documents')}
                    isSaving={savingSection === 'documents'}
                    errors={errors}
                    adminId={adminId}
                    uploadProfileFileUrl={`${API_BASE_URL}/upload-profile-file`}
                />
            </div>
            </div>
        </div>
    );
}