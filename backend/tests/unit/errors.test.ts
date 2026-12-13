import {
  ConflictError,
  ForbiddenError,
  UnauthorizedError,
  ValidationError,
} from '../../src/shared/errors';

describe('application errors', () => {
  it('provides default messages and status metadata', () => {
    expect(new ValidationError()).toMatchObject({
      message: 'Validation failed',
      statusCode: 400,
      code: 'VALIDATION_ERROR',
    });
    expect(new UnauthorizedError()).toMatchObject({
      message: 'Unauthorized',
      statusCode: 401,
      code: 'UNAUTHORIZED',
    });
    expect(new ForbiddenError()).toMatchObject({
      message: 'Forbidden',
      statusCode: 403,
      code: 'FORBIDDEN',
    });
    expect(new ConflictError()).toMatchObject({
      message: 'Conflict',
      statusCode: 409,
      code: 'CONFLICT',
    });
  });
});
