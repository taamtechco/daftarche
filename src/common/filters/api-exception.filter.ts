import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';
import { FastifyReply, FastifyRequest } from 'fastify';
import { ApiError } from '../api-error.js';

function requestPath(req: any): string {
  return String(req?.url || req?.raw?.url || '').split('?')[0];
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: any, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<FastifyReply>();
    const req = host.switchToHttp().getRequest<any>();
    if (exception instanceof HttpException && exception.getStatus() === 401 && requestPath(req).startsWith('/api/v1')) {
      res.header('WWW-Authenticate', 'Bearer');
    }
    if (exception instanceof ApiError) {
      return res.status(exception.status).send({ error: exception.message, ...(exception.fields ? { fields: exception.fields } : {}) });
    }
    if (exception instanceof HttpException) {
      if (exception.getStatus() === 401 && requestPath(req).startsWith('/api/v1')) res.header('WWW-Authenticate', 'Bearer');
      const status = exception.getStatus();
      const resp = exception.getResponse();
      return res.status(status).send(typeof resp === 'string' ? { error: resp } : resp);
    }
    return res.status(500).send({ error: 'خطای داخلی سرور.' });
  }
}