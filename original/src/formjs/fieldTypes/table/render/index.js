// /formjs/table/render/index.js
import { TableFieldRenderer, tableType } from './TableFieldRenderer';
import { useState, useEffect } from 'preact/hooks';

class CustomTableFields {
  constructor(formFields, eventBus) {
    this._eventBus = eventBus;
    this._subscribers = new Set();
    this._formData = {};
    
    // Single class-level listener that updates ALL components
    this._eventBus.on('changed', (event) => {
      const newData = event.data || event.initialData || {};
      
      if (Object.keys(newData).length > 0) {
        this._formData = { ...newData };
        
        // Broadcast to ALL subscribed components
        this._subscribers.forEach(setFormData => {
          setFormData({ ...newData });
        });
      }
    });
    
    // Listen for form init to get initial data
    this._eventBus.on('form.init', (event) => {
      const initialData = event?.data || {};
      
      if (Object.keys(initialData).length > 0) {
        this._formData = { ...initialData };
        
        // Broadcast to all subscribers
        this._subscribers.forEach(setFormData => {
          setFormData({ ...initialData });
        });
      }
    });
    
    const subscribersRef = this._subscribers;
    const getFormData = () => this._formData;
    
    // Wrapper component subscribes to broadcasts
    const TableWrapper = (props) => {
      const [formData, setFormData] = useState(() => {
        const initial = { ...getFormData() };
        return initial;
      });
      
      useEffect(() => {
        // Subscribe this component's setState to broadcasts
        subscribersRef.add(setFormData);
        
        // Sync with current cache immediately
        const currentData = { ...getFormData() };
        if (Object.keys(currentData).length > 0) {
          setFormData(currentData);
        }
        
        return () => {
          subscribersRef.delete(setFormData);
        };
      }, []);
      
      return TableFieldRenderer({ ...props, formData });
    };
    
    TableWrapper.config = TableFieldRenderer.config;
    formFields.register(tableType, TableWrapper);
  }
}

CustomTableFields.$inject = ['formFields', 'eventBus'];

export default {
  __init__: ['tableField'],
  tableField: ['type', CustomTableFields]
};