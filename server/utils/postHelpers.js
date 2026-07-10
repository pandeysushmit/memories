export const normalizeMedia = (post = {}) => {
  if (Array.isArray(post.media) && post.media.length) {
    return post.media;
  }

  if (post.selectedFile) {
    return [
      {
        kind: 'image',
        url: post.selectedFile,
        thumbnailUrl: post.selectedFile,
      },
    ];
  }

  return [];
};

export const normalizeComment = (comment) => {
  if (!comment) {
    return null;
  }

  if (typeof comment === 'string') {
    const [userName, ...rest] = comment.split(':');
    return {
      _id: `legacy-${Math.random().toString(36).slice(2)}`,
      userId: '',
      userName: userName || 'Unknown',
      text: rest.join(':').trim(),
      parentId: null,
      createdAt: null,
      isLegacy: true,
    };
  }

  return {
    _id: String(comment._id || `comment-${Math.random().toString(36).slice(2)}`),
    userId: String(comment.userId || ''),
    userName: comment.userName || 'Unknown',
    text: comment.text || '',
    parentId: comment.parentId ? String(comment.parentId) : null,
    createdAt: comment.createdAt || null,
  };
};

export const normalizePostDocument = (post) => {
  if (!post) {
    return post;
  }

  const normalized = post.toObject ? post.toObject() : { ...post };
  normalized.media = normalizeMedia(normalized);
  normalized.comments = (normalized.comments || []).map(normalizeComment).filter(Boolean);
  return normalized;
};
