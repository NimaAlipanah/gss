import { useState, useEffect, useRef } from 'react'
import { Box, IconButton, InputBase } from '@mui/material'
import { Add as AddIcon, Remove as RemoveIcon } from '@mui/icons-material'

interface NumberInputProps {
  value: string
  onChange: (val: string) => void
  onBlur?: () => void
  error?: boolean
  min?: number
  max?: number
  fullWidth?: boolean
  disabled?: boolean
}

export function NumberInput({
  value,
  onChange,
  onBlur,
  error,
  min = 0,
  max = 200,
  fullWidth = false,
  disabled = false,
}: NumberInputProps) {
  const [localValue, setLocalValue] = useState(value)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    setLocalValue(value)
  }, [value])

  const parseNumber = (v: string): number => {
    const n = parseInt(v, 10)
    return isNaN(n) ? 0 : n
  }

  const clamp = (n: number) => Math.max(min, Math.min(max, n))

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return
    const raw = e.target.value.replace(/[^0-9]/g, '')
    setLocalValue(raw)
    onChange(raw)
  }

  const handleBlur = () => {
    if (disabled) return
    const n = clamp(parseNumber(localValue))
    const clamped = String(n)
    setLocalValue(clamped)
    onChange(clamped)
    onBlur?.()
  }

  const increment = () => {
    if (disabled) return
    const n = clamp(parseNumber(localValue) + 1)
    setLocalValue(String(n))
    onChange(String(n))
  }

  const decrement = () => {
    if (disabled) return
    const n = clamp(parseNumber(localValue) - 1)
    setLocalValue(String(n))
    onChange(String(n))
  }

  const startContinuous = (fn: () => void) => {
    if (disabled) return
    fn()
    intervalRef.current = setInterval(fn, 100)
  }

  const stopContinuous = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        borderRadius: 1.5,
        border: 1,
        borderColor: error ? 'error.main' : 'divider',
        overflow: 'hidden',
        bgcolor: disabled ? 'action.disabledBackground' : 'background.paper',
        opacity: disabled ? 0.6 : 1,
        width: fullWidth ? '100%' : 'auto',
        minHeight: fullWidth ? 44 : 'auto',
      }}
    >
      <IconButton
        size={fullWidth ? 'medium' : 'small'}
        tabIndex={-1}
        disabled={disabled}
        onMouseDown={() => startContinuous(decrement)}
        onMouseUp={stopContinuous}
        onMouseLeave={stopContinuous}
        onTouchStart={() => startContinuous(decrement)}
        onTouchEnd={stopContinuous}
        sx={{
          borderRadius: 0,
          px: fullWidth ? 1.5 : 1,
          minWidth: fullWidth ? 44 : 'auto',
          color: 'text.secondary',
          '&:hover': { color: 'primary.main', bgcolor: 'action.hover' },
          '&:active': { bgcolor: 'action.selected' },
        }}
      >
        <RemoveIcon sx={{ fontSize: fullWidth ? 20 : 16 }} />
      </IconButton>
      <InputBase
        value={localValue}
        onChange={handleChange}
        onBlur={handleBlur}
        disabled={disabled}
        inputProps={{ dir: 'ltr', inputMode: 'numeric', style: { textAlign: 'center' } }}
        sx={{
          flex: fullWidth ? 1 : 'none',
          width: fullWidth ? 'auto' : 48,
          '& input': {
            py: fullWidth ? 1 : 0.75,
            fontSize: fullWidth ? '1rem' : '0.875rem',
            fontWeight: 500,
          },
        }}
      />
      <IconButton
        size={fullWidth ? 'medium' : 'small'}
        tabIndex={-1}
        disabled={disabled}
        onMouseDown={() => startContinuous(increment)}
        onMouseUp={stopContinuous}
        onMouseLeave={stopContinuous}
        onTouchStart={() => startContinuous(increment)}
        onTouchEnd={stopContinuous}
        sx={{
          borderRadius: 0,
          px: fullWidth ? 1.5 : 1,
          minWidth: fullWidth ? 44 : 'auto',
          color: 'text.secondary',
          '&:hover': { color: 'primary.main', bgcolor: 'action.hover' },
          '&:active': { bgcolor: 'action.selected' },
        }}
      >
        <AddIcon sx={{ fontSize: fullWidth ? 20 : 16 }} />
      </IconButton>
    </Box>
  )
}
