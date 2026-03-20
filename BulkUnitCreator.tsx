import React, { useState, useMemo } from 'react';
import { Unit, OccupancyStatus } from '../types';
import { ExclamationTriangleIcon } from './icons';

type UnitTemplate = {
    type: Unit['type'];
    size: number;
};

interface BulkUnitCreatorProps {
    existingUnits: Unit[];
    onAddUnits: (newUnits: Partial<Unit>[]) => void;
}

const BulkUnitCreator: React.FC<BulkUnitCreatorProps> = ({ existingUnits, onAddUnits }) => {
    const [floors, setFloors] = useState<number | ''>('');
    const [unitsPerFloor, setUnitsPerFloor] = useState<number | ''>('');
    const [floorTemplate, setFloorTemplate] = useState<UnitTemplate[]>([]);
    const [generatedUnits, setGeneratedUnits] = useState<Partial<Unit>[]>([]);
    const [showConfirmation, setShowConfirmation] = useState(false);
    const [confirmationData, setConfirmationData] = useState<{
        newUnits: Partial<Unit>[];
        conflictingOccupied: Unit[];
        overwrittenVacantCount: number;
    } | null>(null);

    React.useEffect(() => {
        const numUnits = Number(unitsPerFloor) || 0;
        const newTemplate: UnitTemplate[] = [];
        for (let i = 0; i < numUnits; i++) {
            newTemplate.push({ type: '2 Bedroom', size: 1200 });
        }
        setFloorTemplate(newTemplate);
    }, [unitsPerFloor]);
    
    const handleTemplateChange = (index: number, field: 'type' | 'size', value: string) => {
        const newTemplate = [...floorTemplate];
        if (field === 'type') {
            newTemplate[index].type = value as Unit['type'];
        } else if (field === 'size') {
            newTemplate[index].size = parseInt(value, 10) || 0;
        }
        setFloorTemplate(newTemplate);
    };

    const handleGenerate = () => {
        if (!floors || !unitsPerFloor) {
            alert("Please enter a valid number for floors and units per floor.");
            return;
        }

        const newUnits: Partial<Unit>[] = [];
        for (let floor = 1; floor <= floors; floor++) {
            for (let unitIndex = 0; unitIndex < unitsPerFloor; unitIndex++) {
                const unitNumber = `${floor}${String(unitIndex + 1).padStart(2, '0')}`;
                newUnits.push({
                    unitNumber: unitNumber,
                    type: floorTemplate[unitIndex].type,
                    size: floorTemplate[unitIndex].size,
                });
            }
        }
        setGeneratedUnits(newUnits);

        // Perform redundancy check
        const existingUnitNumbers = new Set(existingUnits.map(u => u.unitNumber));
        const generatedUnitNumbers = new Set(newUnits.map(u => u.unitNumber));
        
        const conflictingUnits = existingUnits.filter(u => generatedUnitNumbers.has(u.unitNumber));
        const conflictingOccupied = conflictingUnits.filter(u => u.status === OccupancyStatus.Occupied);
        const overwrittenVacantCount = conflictingUnits.length - conflictingOccupied.length;

        const trulyNewUnits = newUnits.filter(u => !existingUnitNumbers.has(u.unitNumber!));

        setConfirmationData({
            newUnits: trulyNewUnits,
            conflictingOccupied,
            overwrittenVacantCount,
        });
        setShowConfirmation(true);
    };

    const handleCancel = () => {
        setShowConfirmation(false);
        setConfirmationData(null);
    };

    const handleConfirm = () => {
        if (confirmationData) {
            onAddUnits(confirmationData.newUnits);
            alert(`${confirmationData.newUnits.length} new units have been added to the property.`);
        }
        // Reset state
        handleCancel();
        setGeneratedUnits([]);
    };

    const unitTypes: Unit['type'][] = ['2 Bedroom', '3 Bedroom', 'Commercial Shop', 'Parking Spot', 'Villa'];

    return (
        <div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6 p-4 border border-slate-200 rounded-lg">
                <div>
                    <label htmlFor="floors" className="block text-sm font-medium text-slate-700">Number of Floors</label>
                    <input
                        type="number"
                        id="floors"
                        value={floors}
                        onChange={(e) => setFloors(e.target.value === '' ? '' : parseInt(e.target.value, 10))}
                        min="1"
                        placeholder="e.g., 23"
                        className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                    />
                </div>
                <div>
                    <label htmlFor="unitsPerFloor" className="block text-sm font-medium text-slate-700">Units per Floor</label>
                    <input
                        type="number"
                        id="unitsPerFloor"
                        value={unitsPerFloor}
                        onChange={(e) => setUnitsPerFloor(e.target.value === '' ? '' : parseInt(e.target.value, 10))}
                        min="1"
                        placeholder="e.g., 8"
                        className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                    />
                </div>
                {unitsPerFloor > 0 && <div className="md:col-span-3">
                     <h4 className="text-md font-semibold text-slate-800 mb-2">Floor 1 Template</h4>
                     <p className="text-sm text-slate-500 mb-3">Define the unit types for the first floor. This template can be applied to all other floors.</p>
                     <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-4">
                        {floorTemplate.map((unit, index) => (
                            <div key={index} className="bg-slate-50 p-3 rounded-md border border-slate-200">
                                <label className="block text-sm font-medium text-slate-700 mb-2">Unit #{index + 1}</label>
                                
                                <label className="block text-xs font-medium text-slate-600">Type</label>
                                <select
                                    value={unit.type}
                                    onChange={(e) => handleTemplateChange(index, 'type', e.target.value)}
                                    className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-slate-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
                                >
                                    {unitTypes.map(type => <option key={type} value={type}>{type}</option>)}
                                </select>
                                
                                <label className="block text-xs font-medium text-slate-600 mt-2">Size (sqft)</label>
                                <input
                                    type="number"
                                    value={unit.size}
                                    onChange={(e) => handleTemplateChange(index, 'size', e.target.value)}
                                    className="mt-1 block w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                                />
                            </div>
                        ))}
                     </div>
                </div>}
                <div className="md:col-span-3 text-right">
                     <button
                        onClick={handleGenerate}
                        disabled={!floors || !unitsPerFloor || floors <= 0 || unitsPerFloor <= 0}
                        className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-slate-400 disabled:cursor-not-allowed"
                    >
                        Generate & Check Units
                    </button>
                </div>
            </div>

            {showConfirmation && confirmationData && (
                <div className="border-t border-slate-200 pt-6">
                    <h3 className="text-lg font-bold text-slate-800 mb-4">Confirmation Required</h3>
                    {confirmationData.conflictingOccupied.length > 0 ? (
                        <div className="bg-red-50 border-l-4 border-red-400 p-4">
                            <div className="flex">
                                <div className="flex-shrink-0">
                                    <ExclamationTriangleIcon className="h-5 w-5 text-red-400" aria-hidden="true" />
                                </div>
                                <div className="ml-3">
                                    <h3 className="text-sm font-medium text-red-800">Action Blocked: Cannot Overwrite Occupied Units</h3>
                                    <div className="mt-2 text-sm text-red-700">
                                        <p>The following units are already occupied by tenants and cannot be changed:</p>
                                        <ul className="list-disc pl-5 space-y-1 mt-2">
                                            {confirmationData.conflictingOccupied.map(unit => (
                                                <li key={unit.id}><strong>Unit {unit.unitNumber}</strong></li>
                                            ))}
                                        </ul>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4">
                            <div className="flex">
                                <div className="flex-shrink-0">
                                    <ExclamationTriangleIcon className="h-5 w-5 text-yellow-400" aria-hidden="true" />
                                </div>
                                <div className="ml-3">
                                    <h3 className="text-sm font-medium text-yellow-800">Please review the changes</h3>
                                    <div className="mt-2 text-sm text-yellow-700">
                                        <ul className="list-disc pl-5 space-y-1">
                                            <li>You are about to add <strong>{confirmationData.newUnits.length}</strong> new units.</li>
                                            {confirmationData.overwrittenVacantCount > 0 && (
                                                <li><strong>{confirmationData.overwrittenVacantCount}</strong> existing vacant unit(s) with matching numbers will be ignored.</li>
                                            )}
                                        </ul>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                     <div className="mt-6 flex justify-end space-x-3">
                         <button
                            type="button"
                            onClick={handleCancel}
                            className="bg-white py-2 px-4 border border-slate-300 rounded-md shadow-sm text-sm font-medium text-slate-700 hover:bg-slate-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={handleConfirm}
                            disabled={confirmationData.conflictingOccupied.length > 0}
                            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-green-600 hover:bg-green-700 disabled:bg-slate-400 disabled:cursor-not-allowed"
                        >
                            Confirm & Add Units
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BulkUnitCreator;