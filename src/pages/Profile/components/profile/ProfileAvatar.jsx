import React, { useRef, useState, useEffect } from 'react';
import AvatarEditor from 'react-avatar-editor';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { useDisplayPhotoSrc } from '../../../../hooks/useDisplayPhotoSrc';
import { nativePlatform } from '../../../../mobile/native/platform';

const FALLBACK_AVATAR =
    'data:image/svg+xml,' +
    encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
        '<circle cx="50" cy="50" r="50" fill="#2563eb"/>' +
        '<circle cx="50" cy="38" r="16" fill="#fff"/>' +
        '<path d="M22 82c4-14 16-22 28-22s24 8 28 22" fill="#fff"/></svg>'
    );

export const ProfileAvatar = ({ imageUrl, onImageChange }) => {
    // Use imageUrl as the initial state for the image source
    const [image, setImage] = useState(imageUrl || '');
    const [isEditing, setIsEditing] = useState(false);
    const editorRef = useRef(null);
    const fileInputRef = useRef(null);
    const pickingRef = useRef(false);
    const photoSrc = useDisplayPhotoSrc(isEditing ? '' : imageUrl);
    const [photoBroken, setPhotoBroken] = useState(false);

    useEffect(() => {
        setPhotoBroken(false);
    }, [photoSrc]);

    // Sync internal state when imageUrl prop changes (e.g. after successful upload)
    useEffect(() => {
        if (imageUrl && !isEditing) {
            setImage(imageUrl);
        }
    }, [imageUrl, isEditing]);

    const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
    const handleChoosePhoto = async () => {
        if (nativePlatform() !== 'android') {
            fileInputRef.current?.click();
            return;
        }
        if (pickingRef.current) return;
        pickingRef.current = true;
        try {
            const photo = await Camera.getPhoto({
                source: CameraSource.Prompt,
                resultType: CameraResultType.DataUrl,
                width: 1024,
                height: 1024,
                promptLabelHeader: 'Change profile photo',
                promptLabelPhoto: 'Choose from gallery',
                promptLabelPicture: 'Take photo',
            });
            if (!photo.dataUrl) throw new Error('No photo returned');
            setImage(photo.dataUrl);
            setIsEditing(true);
        } catch (error) {
            if (!/cancel/i.test(String(error?.message || ''))) {
                onImageChange?.(null, 'Could not open the camera or gallery. Check app permissions and try again.');
            }
        } finally {
            pickingRef.current = false;
        }
    };


    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            const ext = '.' + (file.name.split('.').pop() || '').toLowerCase();
            const isValidType = ALLOWED_IMAGE_TYPES.includes(file.type) || ALLOWED_EXTENSIONS.includes(ext);
            if (!isValidType) {
                if (typeof onImageChange === 'function') {
                    onImageChange(null, 'Please upload only image files (JPEG, PNG, GIF, or WebP). Unsupported formats like .exe are not allowed.');
                }
                e.target.value = '';
                return;
            }
            setImage(file);
            setIsEditing(true);
        }
    };

    const handleSave = () => {
        if (!editorRef.current) return;
        const canvas = editorRef.current.getImageScaledToCanvas();
        canvas.toBlob(
            (blob) => {
                if (!blob) {
                    if (typeof onImageChange === 'function') {
                        onImageChange(null, 'Could not process image. Try another photo or format.');
                    }
                    return;
                }
                onImageChange(blob);
                setIsEditing(false);
            },
            'image/png',
            0.92
        );
    };

    const handleCancel = () => {
        setIsEditing(false);
        // 🛑 Ensure the image state reverts to the original URL string (prop)
        // This is important if the user canceled before saving.
        setImage(imageUrl); 
    };

    return (
        <div className="profile-avatar-container">
            {isEditing ? (
                <div className="avatar-editor-wrapper">
                    <AvatarEditor
                        ref={editorRef}
                        image={image} // This is the File object or original URL string
                        width={140}
                        height={140}
                        border={20}
                        borderRadius={70}
                        color={[255, 255, 255, 0.6]}
                        scale={1.2}
                    />
                    <div className="avatar-editor-actions">
                        <button className="save-btn" onClick={handleSave}>Save</button>
                        <button className="edit-btn" onClick={handleCancel}>Cancel</button>
                    </div>
                </div>
            ) : (
                <div 
                    className="avatar-wrapper" 
                    onClick={handleChoosePhoto}
                    // 🛑 Ensure the cursor indicates it's clickable (for better UX)
                    style={{ cursor: 'pointer' }} 
                >
                    <img
                        src={photoSrc && !photoBroken ? photoSrc : FALLBACK_AVATAR}
                        alt=""
                        className="avatar"
                        onError={() => setPhotoBroken(true)}
                    />
                    <div className="avatar-overlay">Change</div>
                    <input
                        type="file"
                        ref={fileInputRef}
                        accept="image/*"
                        onClick={(event) => event.stopPropagation()}
                        onChange={handleFileChange}
                        style={{ display: 'none' }}
                    />
                </div>
            )}
        </div>
    );
}
