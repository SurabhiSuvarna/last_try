export function explicitConfirmIntent(message?: string): boolean {
    if (!message) return false
    return /confirm|proceed|yes/i.test(message)
  }
  
  export function explicitCreateIntent(message?: string): boolean {
    if (!message) return false
    return /create|generate|issue/i.test(message)
  }