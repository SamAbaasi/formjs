import { engineClient } from '@/utils/api';
import { Form } from '@bpmn-io/form-js';
import type { FormOptions } from '@bpmn-io/form-js';
import { FormEditor } from '@bpmn-io/form-js';
import type { FormEditorOptions } from '@bpmn-io/form-js';

import GridFieldRenderExtension from '@/formjs/fieldTypes/gridField/render/index.js';
import GridFieldPropertiesPanelExtension from '@/formjs/fieldTypes/gridField/propertiesPanel/index.js';
import DropdownFieldRenderExtension from '@/formjs/fieldTypes/dropdown/render/index.js';
import DropdownFieldPropertiesPanelExtension from '@/formjs/fieldTypes/dropdown/propertiesPanel/index.js';
import SelectFieldRenderExtension from '@/formjs/fieldTypes/select/render/index.js';
import RadioFieldRenderExtension from '@/formjs/fieldTypes/radio/render/index.js';
import RadioFieldPropertiesPanelExtension from '@/formjs/fieldTypes/radio/propertiesPanel/index.js';
import ChecklistFieldRenderExtension from '@/formjs/fieldTypes/checklist/render/index.js';
import ChecklistFieldPropertiesPanelExtension from '@/formjs/fieldTypes/checklist/propertiesPanel/index.js';
import AttachmentFieldRenderExtension from '@/formjs/fieldTypes/attachment/render/index.js';
import AttachmentFieldPropertiesPanelExtension from '@/formjs/fieldTypes/attachment/propertiesPanel/index.js';
import DateTimeFieldRenderExtension from '@/formjs/fieldTypes/DateTime/render/index.js';
import DateTimeFieldPropertiesPanelExtension from '@/formjs/fieldTypes/DateTime/propertiesPanel/index.js';
import ImageViewFieldRenderExtension from '@/formjs/fieldTypes/ImageViewField/render/index.js';
import ImageViewFieldPropertiesPanelExtension from '@/formjs/fieldTypes/ImageViewField/propertiesPanel/index.js';
import ImageViewFormFieldRenderExtension from '@/formjs/fieldTypes/ImageViewFieldForm/render/index.js';
import ImageViewFormFieldPropertiesPanelExtension from '@/formjs/fieldTypes/ImageViewFieldForm/propertiesPanel/index.js';
import AutoFillPropertiesPanelExtension from '@/formjs/fieldTypes/common/propertiesPanel/index.js';
import TabTitlePropertiesPanelExtension from '@/formjs/fieldTypes/common/propertiesPanel/TabTitleModule.js';
import RecordAutoFillPropertiesPanelExtension from '@/formjs/fieldTypes/common/propertiesPanel/RecordAutoFillModule.js';
import GridFieldValidationModule from '@/formjs/extention/GridFieldValidation/GridFieldValidationModule';
import HtmlFieldRenderExtension from '@/formjs/fieldTypes/html/render/index.js';
import HtmlFieldPropertiesPanelExtension from '@/formjs/fieldTypes/html/propertiesPanel/index.js';
import DynamicListFieldRenderExtension from '@/formjs/fieldTypes/dynamicList/render/index.js';
import DynamicListFieldPropertiesPanelExtension from '@/formjs/fieldTypes/dynamicList/propertiesPanel/index.js';

import {
  DateTimeValidationPropertiesExtension,
  DateTimeValidationEvaluatorExtension
} from '@/formjs/extention/Validation';

import ExtentionPropertiesProvider from '@/formjs/extention';
import FeelRuntimeEvaluatorModule from '@/formjs/extention/evaluations';
import FieldLockModule from '@/formjs/extention/FieldLock/FieldLock';
import HideIfModule from '@/formjs/extention/HideIfEntry/HideIfModule.js';
import TableFieldRenderExtension from '@/formjs/fieldTypes/table/render/index.js';
import TableFieldPropertiesPanelExtension from '@/formjs/fieldTypes/table/propertiesPanel/index.js';

/**
 * Custom runtime form that extends bpmn-io Form to support
 * Camunda task attachment uploads and rendering state tracking.
 */
export class CustomForm extends Form {
  private _isRendered: boolean = false;
  private _containerElement: Element | null = null;

  constructor(options: FormOptions = {}) {
    const mergedOptions: FormOptions = {
      ...options,
      additionalModules: [
        GridFieldRenderExtension,
        DropdownFieldRenderExtension,
        SelectFieldRenderExtension, // our dropdown for the built-in select + taglist
        RadioFieldRenderExtension,
        ChecklistFieldRenderExtension,
        AttachmentFieldRenderExtension,
        DateTimeFieldRenderExtension,
        ImageViewFieldRenderExtension,
        ImageViewFormFieldRenderExtension,
        HtmlFieldRenderExtension,
        DynamicListFieldRenderExtension,
        FeelRuntimeEvaluatorModule,
        DateTimeValidationEvaluatorExtension,
        GridFieldValidationModule,
        TableFieldRenderExtension,
        ...(options.additionalModules || []),
        FieldLockModule // last: it wraps every registered field
      ]
    };

    super(mergedOptions);
    this._containerElement = typeof options.container === 'string'
      ? document.querySelector(options.container)
      : options.container || null;

    try {
      const eventBus = this.get('eventBus');
      if (eventBus && !eventBus._pendingFilesRef) {
        eventBus._pendingFilesRef = { current: new Map() };
      }
    } catch (e) {
      console.warn('⚠️ [CustomForm Constructor] Could not initialize _pendingFilesRef:', e);
    }
  }

  /**
   * Check if the form has been rendered.
   */
  get isRendered(): boolean {
    return this._isRendered;
  }

  get containerElement(): Element | null {
    return this._containerElement;
  }

  /**
   * Override importSchema to track rendering state and emit custom event.
   */
  async importSchema(schema: any, data?: any): Promise<any> {
    try {
      const result = await super.importSchema(schema, data);

      this._isRendered = true;

      try {
        const eventBus = this.get('eventBus');
        if (eventBus) {
          eventBus.fire('form.rendered', { form: this });
        }
      } catch (e) {
        console.warn('⚠️ [CustomForm] Could not fire form.rendered event:', e);
      }

      return result;
    } catch (error) {
      this._isRendered = false;
      throw error;
    }
  }

  /**
   * Override destroy to reset rendered state.
   */
  destroy(): void {
    this._isRendered = false;
    super.destroy();
  }

  /**
   * Upload a file as an attachment for the given task.
   */
  async uploadFileAsAttachment(taskId: string, file: File, description = '') {
    const formData = new FormData();
    formData.append('attachmentName', file.name);
    formData.append('attachmentType', file.type || 'application/octet-stream');
    formData.append('attachmentDescription', description || 'Uploaded via CustomForm');
    formData.append('content', file);

    // Camunda engine-rest through the core proxy (Bearer token)
    const response = await engineClient.post(`/task/${taskId}/attachment/create`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  }

  /**
   * Attach listeners to all file inputs with data-attach="true"
   * after the form schema is rendered.
   */
  registerFileUploadHandler(taskId: string) {
    const inputs = this._container?.querySelectorAll<HTMLInputElement>(
      'input[type="file"][data-attach="true"]'
    );
    if (!inputs?.length) return;

    inputs.forEach((input) => {
      input.addEventListener('change', async (event) => {
        const file = (event.target as HTMLInputElement).files?.[0];
        if (!file) return;

        try {
          await this.uploadFileAsAttachment(taskId, file, `File field: ${input.name}`);
          alert(`✅ File "${file.name}" uploaded successfully!`);
        } catch (err) {
          console.error('Attachment upload failed', err);
          alert(`❌ Upload failed: ${(err as Error).message}`);
        }
      });
    });
  }
}

/**
 * Custom editor extension with Auto-Fill support, ImageView field, and Hide If logic
 */
export class CustomFormEditor extends FormEditor {
  private _isRendered: boolean = false;

  constructor(options: FormEditorOptions = {}) {
    const mergedOptions: FormEditorOptions = {
      ...options,
      additionalModules: [
        GridFieldRenderExtension,
        GridFieldPropertiesPanelExtension,
        DropdownFieldRenderExtension,
        SelectFieldRenderExtension, // our dropdown for the built-in select + taglist
        DropdownFieldPropertiesPanelExtension,
        RadioFieldRenderExtension,
        RadioFieldPropertiesPanelExtension,
        ChecklistFieldRenderExtension,
        ChecklistFieldPropertiesPanelExtension,
        AttachmentFieldRenderExtension,
        AttachmentFieldPropertiesPanelExtension,
        DateTimeFieldRenderExtension,
        DateTimeFieldPropertiesPanelExtension,
        ImageViewFieldRenderExtension,
        ImageViewFieldPropertiesPanelExtension,
        ImageViewFormFieldRenderExtension,
        ImageViewFormFieldPropertiesPanelExtension,
        AutoFillPropertiesPanelExtension,
        TabTitlePropertiesPanelExtension,
        TableFieldRenderExtension,
        TableFieldPropertiesPanelExtension,
        HtmlFieldRenderExtension,
        HtmlFieldPropertiesPanelExtension,
        DynamicListFieldRenderExtension,
        DynamicListFieldPropertiesPanelExtension,
        ExtentionPropertiesProvider,
        DateTimeValidationPropertiesExtension,
        HideIfModule,
        RecordAutoFillPropertiesPanelExtension,
        ...(options.additionalModules || [])
      ]
    };

    super(mergedOptions);
  }

  /**
   * Check if the editor has been rendered.
   */
  get isRendered(): boolean {
    return this._isRendered;
  }

  /**
   * Override importSchema to track rendering state and emit custom event.
   */
  async importSchema(schema: any, data?: any): Promise<any> {
    try {
      const result = await super.importSchema(schema, data);

      this._isRendered = true;

      try {
        const eventBus = this.get('eventBus');
        if (eventBus) {
          eventBus.fire('form.rendered', { form: this });
        }
      } catch (e) {
        console.warn('⚠️ [CustomFormEditor] Could not fire form.rendered event:', e);
      }

      return result;
    } catch (error) {
      this._isRendered = false;
      throw error;
    }
  }

  /**
   * Override destroy to reset rendered state.
   */
  destroy(): void {
    this._isRendered = false;
    super.destroy();
  }
}