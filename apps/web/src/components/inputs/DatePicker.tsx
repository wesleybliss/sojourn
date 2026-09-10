import { cn } from '@repo/shared/utils'
import dayjs from 'dayjs'
import { CalendarIcon } from 'lucide-react'
import { useMemo,useState } from 'react'

import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover'

interface DatePickerProps {
    buttonClassName?: string
    buttonVariant?: 'default' | 'link' | 'outline' | 'destructive' | 'secondary' | 'ghost' | null | undefined
    date?: Date
    onSelect: (date: Date | undefined) => void | Promise<void>
}

const DatePicker = ({
    buttonClassName = '',
    buttonVariant = 'outline',
    date,
    onSelect,
}: DatePickerProps) => {
    
    const [open, setOpen] = useState(false)
    
    const value = useMemo(() => date ? dayjs(date) : undefined, [date])
    const month = useMemo(() => value ? new Date(value.year(), value.month()) : undefined, [value])
    const endMonth = useMemo(() => dayjs().add(2, 'year').endOf('month').toDate(), [])
    
    return (
        
        <Popover open={open} onOpenChange={setOpen}>
            
            <PopoverTrigger asChild>
                <Button
                    variant={buttonVariant}
                    className={cn(
                        'justify-start text-left font-normal',
                        !date && 'text-muted-foreground',
                        buttonClassName,
                    )}>
                    <CalendarIcon />
                    {date ? dayjs(date).format( 'MMM DD, YYYY') : <span>Pick a date</span>}
                </Button>
            </PopoverTrigger>
            
            <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                    mode="single"
                    captionLayout="dropdown"
                    defaultMonth={month}
                    endMonth={endMonth}
                    selected={value ? value.toDate() : undefined}
                    onSelect={(...args) => {
                        onSelect(args?.[0])
                        setOpen(false)
                    }} />
            </PopoverContent>
        
        </Popover>
        
    )
    
}

export default DatePicker
