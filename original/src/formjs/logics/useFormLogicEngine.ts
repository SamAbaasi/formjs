// file: useFormLogicEngine.ts
import { getApiClient, prepareApiGetRequest } from "@/utils/api";
import { extractMappedValueFromResponse } from "@/utils/apiSchemaMapper";
import axios from "axios";
import { useEffect, useRef } from "react";

export function useFormLogicEngine(form: any, schema: any) {

    const emptyValue = (field: any) => {
        if (field.type == "number")
            return null;

        if (field.isMulti)
            return [];

        if (["attachment", "imageuploader", "checklist"].includes(field.type))
            return [];

        return "";
    }

    const updateFieldValue = (formInstance: any, fieldKey: string, value: any): void => {
        try {
            // Get current state
            const form = formInstance as any;
            const currentState = form._getState();

            // Update the data
            const updatedData = {
                ...currentState.data,
                [fieldKey]: value
            };

            // Set the new state
            form._setState({
                ...currentState,
                data: updatedData
            });

        } catch (error) {
        }
    };

    // Store original labels to restore later
    const originalDescriptionsRef = useRef<Map<string, string>>(new Map());

    // Helper: recursively updates a field's description in nested components
    const updateFieldDescription = (
        components: any[],
        fieldKey: string,
        description: string
    ): boolean => {
        for (const component of components) {
            if (component.key === fieldKey) {
                component.description = description;
                return true; // field updated
            }
            if (component.type === 'group' && Array.isArray(component.components)) {
                if (updateFieldDescription(component.components, fieldKey, description)) {
                    return true; // field updated in nested group
                }
            }
        }
        return false; // field not found
    };

    // Main function: set loading state for a field
    const setFieldLoading = (fieldKey: string, isLoading: boolean) => {
        try {
            const currentState = form._getState();
            const currentData = currentState.data;
            const schema = { ...currentState.schema }; // shallow copy of schema

            // Preserve original description on first use
            if (!originalDescriptionsRef.current.has(fieldKey)) {
                const allComponents = getAllComponents(schema.components || []);
                const field = allComponents.find((c) => c.key === fieldKey);
                originalDescriptionsRef.current.set(fieldKey, field?.description || '');
            }

            const originalDescription = originalDescriptionsRef.current.get(fieldKey) || '';

            // Update the field description in-place
            const updated = updateFieldDescription(
                schema.components || [],
                fieldKey,
                isLoading ? `Loading... ${originalDescription}` : originalDescription
            );

            if (!updated) {
                return;
            }

            // Import schema while keeping current form data
            form.importSchema(schema, currentData);
        } catch (error) {
        }
    };

    // Get all components recurcievly
    const getAllComponents = (components: any[] = []): any[] => {
        return components.flatMap((component) => {
            if (component.type === "group" && Array.isArray(component.components)) {
                return [component, ...getAllComponents(component.components)];
            }
            return [component];
        });
    };


    useEffect(() => {
        if (!form || !schema) return;

        let previousData: Record<string, any> = {};

        const autoFillLogichandler = async (event: any) => {
            const formData = event.data || {};
            const schemaComponents = getAllComponents(schema?.components || []);


            // Detect changed key(s)
            const changedKeys = Object.keys(formData).filter(
                (key) => formData[key] !== previousData[key]
            );

            // Update snapshot for next comparison
            previousData = { ...formData };

            if (changedKeys.length === 0) return;

            // Step 1: Find ALL affected fields for changed keys
            const affectedFields: Array<{
                field: any;
                logic: any;
                selectedValue: any;
            }> = [];

            for (const changedKey of changedKeys) {
                const selectedValue = formData[changedKey];

                for (const field of schemaComponents) {
                    const logic = field.autoFillLogic;
                    if (!logic) continue;

                    if (logic.filterBy === `=${changedKey}`) {
                        updateFieldValue(form, field.key, emptyValue(field));
                    }
                }

                if (!selectedValue) continue;

                for (const field of schemaComponents) {
                    const logic = field.autoFillLogic;
                    if (!logic) continue;

                    if (logic.filterBy === `=${changedKey}`) {
                        affectedFields.push({
                            field,
                            logic,
                            selectedValue
                        });
                    }
                }
            }

            // If no affected fields, exit early
            if (affectedFields.length === 0) return;

            for (const { field } of affectedFields) {
                updateFieldValue(form, field.key, emptyValue(field));
            }


            // Step 2: Clear all affected fields and show loading indicators UPFRONT
            for (const { field } of affectedFields) {
                updateFieldValue(form, field.key, emptyValue(field));
            }

            // Show all loading indicators after clearing values
            for (const { field } of affectedFields) {
                setFieldLoading(field.key, true);
            }

            // Small delay to ensure UI updates
            await new Promise(resolve => setTimeout(resolve, 50));

            // Step 3: Make ALL API calls in PARALLEL
            const apiPromises = affectedFields.map(async ({ field, logic, selectedValue }) => {
                try {
                    const serachkey = logic.predefined_api_details.search_key || logic.filterKey || 'search';

                    const apiClient = getApiClient(logic.endpoint) ?? axios
                    const { path, params } = prepareApiGetRequest(logic.endpoint, {
                        [serachkey]: selectedValue,
                        filter_type: 'exact',
                    });

                    const { data } = await apiClient.get(path, { params });

                    const newValue = extractMappedValueFromResponse(
                        data,
                        logic.mapResult,
                        {
                            fields: logic.predefined_api_details?.fields,
                            field_mappings: logic.predefined_api_details?.field_mappings,
                            result_key: logic.predefined_api_details?.result_key,
                        }
                    );
                    updateFieldValue(form, field.key, newValue ?? emptyValue(field));
                } catch (err) {
                    updateFieldValue(form, field.key, emptyValue(field));
                } finally {
                    // Hide loading indicator for this specific field
                    setFieldLoading(field.key, false);
                }
            });

            // Wait for all API calls to complete
            await Promise.allSettled(apiPromises);
        };

        form.on("changed", autoFillLogichandler);

        return () => {
            form.off("changed", autoFillLogichandler);

            // Clean up - restore all original labels
            originalDescriptionsRef.current.forEach((_, fieldKey) => {
                setFieldLoading(fieldKey, false);
            });
        };

    }, [form, schema]);
}

