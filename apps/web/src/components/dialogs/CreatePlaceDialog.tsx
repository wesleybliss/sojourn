import { useWireState } from '@forminator/react-wire'
import type { GeonamesCity, ToNumber } from '@repo/shared/types'
import { getCountryNameFromCode } from '@shared/utils/i18n'
import { ReactElement, useEffect, useState } from 'react'
import ReactCountryFlag from 'react-country-flag'
import { useTranslation } from 'react-i18next'

import SearchItemsDialog from '@/components/dialogs/SearchItemsDialog'
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select'
import { useCitiesSearchQuery } from '@/lib/queries/cities'
import * as store from '@/store'

const PopulationCounts = [
    '0', '500', '1000', '5000', '10000', '50000', '100000', '500000', '1000000', 'N/A',
] as const

type PopulationCountString = typeof PopulationCounts[number]
type PopulationCount = ToNumber<Exclude<PopulationCountString, 'N/A'>>

type CreatePlaceDialogFilters = {
    countryCode: string | undefined
    minimumPopulation: PopulationCount | undefined
}

export interface CreatePlaceDialogProps {
    onConfirm: (item: GeonamesCity) => Promise<void>
}

// Invoked as a hook during render by SearchItemsDialog (stable call site).
const useCitiesSearch = (filters: CreatePlaceDialogFilters) => (query: string) => {
    // eslint-disable-next-line react-hooks/rules-of-hooks -- SearchItemsDialog calls this as a hook
    return useCitiesSearchQuery({
        query,
        ...filters,
    })
}

const DEBUG = true

const CreatePlaceDialog = ({
    onConfirm,
}: CreatePlaceDialogProps) => {
    
    const [createPlaceDialogOpen, setCreatePlaceDialogOpen] = useWireState(store.createPlaceDialogOpen)
    
    const [debouncedQuerySnapshot, setDebouncedQuerySnapshot] = useState<string>('')
    const [filters, setFilters] = useState<CreatePlaceDialogFilters>({
        countryCode: undefined,
        minimumPopulation: 5000,
    })
    
    const { t, i18n } = useTranslation()
    
    const queryFn = useCitiesSearch(filters)
    
    const formatQuery = (query: string) => {
        
        const parts = query.split(' ')
        
        if (parts.length === 2 && parts[1].length === 2)
            return parts[0]
        
        return query
        
    }
    
    useEffect(() => {
        
        const parts = debouncedQuerySnapshot.split(' ')
        
        if (parts.length === 2 && parts[1].length === 2)
            setFilters(prev => prev.countryCode === parts[1]
                ? prev : { ...prev, countryCode: parts[1] })
        
    }, [debouncedQuerySnapshot])
    
    const renderInput = (inputField: ReactElement) => (
        <div className="flex items-center gap-2">
            {inputField}
            <Select
                value={filters.minimumPopulation?.toString()}
                onValueChange={(value: string) => setFilters(prev => ({
                    ...prev,
                    minimumPopulation: parseInt(value, 10) as PopulationCount,
                }))}>
                <SelectTrigger className="w-fit shrink max-w-48">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    <SelectGroup>
                        <SelectLabel>Count</SelectLabel>
                        {PopulationCounts.map(it => (
                            <SelectItem
                                key={`CreatePlaceDialog-population-count-${it}`}
                                value={it}>
                                {it}
                            </SelectItem>
                        ))}
                    </SelectGroup>
                </SelectContent>
            </Select>
        </div>
    )
    
    return (
        
        <SearchItemsDialog
            open={createPlaceDialogOpen}
            setOpen={setCreatePlaceDialogOpen}
            title={t($ => $.places.components.CreatePlaceDialog.title)}
            description={t($ => $.places.components.CreatePlaceDialog.description)}
            queryFn={queryFn}
            placeholder={t($ => $.places.components.CreatePlaceDialog.inputPlaceholder)}
            submitLabel={t($ => $.places.components.CreatePlaceDialog.submitLabel)}
            onSubmit={async (item: GeonamesCity) => {
                if (DEBUG) console.log('@todo handle create place', item)
                else await onConfirm(item)
            }}
            formatQuery={formatQuery}
            onQueryChange={setDebouncedQuerySnapshot}
            renderInput={renderInput}
            renderItem={(item: GeonamesCity) => (
                <div className="flex items-center justify-between gap-3 w-full px-2 py-1">
                    <div className="grow">
                        {item.name}
                    </div>
                    <div className="flex flex-col gap-1 text-end">
                        {item.countryCode && (
                            <span className="text-sm">
                                {getCountryNameFromCode(item.countryCode, i18n.language)}
                                <br />
                            </span>
                        )}
                        <span className="text-xs">{item.timezone}</span>
                    </div>
                    {item.countryCode && (
                        <div className="flex flex-col justify-center
                            border border-primary/10 rounded-full size-12 text-center">
                            <ReactCountryFlag
                                className="text-center"
                                countryCode={item.countryCode}
                                style={{
                                    fontSize: '1.5em',
                                    lineHeight: '2em',
                                }} />
                        </div>
                    )}
                </div>
            )} />
        
    )
    
}

export default CreatePlaceDialog
