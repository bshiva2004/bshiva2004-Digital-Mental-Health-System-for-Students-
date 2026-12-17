import { Router } from 'express';
import {
    getAllResources,
    getResourceById,
    getRecommendedResources,
    createResource,
    updateResource,
    deleteResource,
    incrementViewCount,
    toggleLike,
    toggleSave,
    getSavedResources,
} from '../controllers/resource.controller.js';
import { verifyJWT } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';

const router = Router();

router.use(verifyJWT);

// Any authenticated user
router.get('/', getAllResources);
router.get('/recommended', requireRole('student', 'peer'), getRecommendedResources);
router.get('/saved', getSavedResources);
router.get('/:resourceId', getResourceById);
router.patch('/:resourceId/view', incrementViewCount);
router.patch('/:resourceId/like', toggleLike);
router.patch('/:resourceId/save', toggleSave);

// Admin only
router.post('/', requireRole('admin'), createResource);
router.put('/:resourceId', requireRole('admin'), updateResource);
router.delete('/:resourceId', requireRole('admin'), deleteResource);

export default router;
