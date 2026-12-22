// /formjs/datetime/render/index.js
import { DateTimeFieldRenderer, datetimeType } from './DateTimeFieldRenderer';

class CustomFormFields {
  constructor(formFields) {
    formFields.register(datetimeType, DateTimeFieldRenderer);
  }
}

CustomFormFields.$inject = ['formFields'];

export default {
  __init__: ['datetimeField'],
  datetimeField: ['type', CustomFormFields]
};