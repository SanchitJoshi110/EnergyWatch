import { HttpError } from './httpError.js'

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error)
  if (error instanceof HttpError) {
    return res.status(error.status).json({ message: error.message, ...error.extra })
  }
  if (error.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ message: 'File is larger than 2 MB' })
  }
  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return res.status(400).json({ message: error.message })
  }
  if (error.code === 11000) {
    return res.status(409).json({ message: 'A record with these details already exists' })
  }
  console.error(error)
  return res.status(500).json({ message: 'Something went wrong on the server' })
}
