import api from '../api/axios';

// Get all resources (paginated, filterable)
export const getAllResources = (params = {}) =>
    api.get('/resources', { params });

// Get recommended resources based on PHQ score
export const getRecommendedResources = (params = {}) =>
    api.get('/resources/recommended', { params });

// Get single resource by ID
export const getResourceById = (resourceId) =>
    api.get(`/resources/${resourceId}`);

// Get saved/bookmarked resources
export const getSavedResources = (params = {}) =>
    api.get('/resources/saved', { params });

// Increment view count
export const incrementViewCount = (resourceId) =>
    api.patch(`/resources/${resourceId}/view`);

// Toggle like
export const toggleLike = (resourceId) =>
    api.patch(`/resources/${resourceId}/like`);

// Toggle save/bookmark
export const toggleSave = (resourceId) =>
    api.patch(`/resources/${resourceId}/save`);
