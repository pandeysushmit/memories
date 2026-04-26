import jwt from 'jsonwebtoken';

export const getUserIdFromToken = (authorizationHeader = '') => {
  const token = authorizationHeader.startsWith('Bearer ')
    ? authorizationHeader.split(' ')[1]
    : authorizationHeader;

  if (!token) {
    return null;
  }

  const isCustomAuth = token.length < 500;

  if (isCustomAuth) {
    const decodedData = jwt.verify(token, 'test');
    return decodedData?.id || null;
  }

  const decodedData = jwt.decode(token);
  return decodedData?.sub || null;
};
