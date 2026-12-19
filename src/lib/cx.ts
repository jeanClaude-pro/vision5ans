import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export const cx = (...parts: ClassValue[]) => twMerge(clsx(parts))
