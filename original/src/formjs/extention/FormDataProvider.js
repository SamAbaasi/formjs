// src/formjs/extention/FormDataProvider.js
// Make sure this file has .js extension, not .ts

export function FormDataProvider(form, eventBus) {
  this._form = form;
  this._eventBus = eventBus;
  this._subscribers = new Set();
    
  var self = this;
  
  // Listen for form changes
  this._eventBus.on('changed', function() {
    self._notifySubscribers();
  });
}

/**
 * Get current form data
 */
FormDataProvider.prototype.getFormData = function() {
  if (!this._form || !this._form._state) {
    return {};
  }
  return this._form._state.data || {};
};

/**
 * Subscribe to form data changes
 */
FormDataProvider.prototype.subscribe = function(callback) {
  this._subscribers.add(callback);
  
  var self = this;
  return function() {
    self._subscribers.delete(callback);
  };
};

/**
 * Notify subscribers
 */
FormDataProvider.prototype._notifySubscribers = function() {
  var formData = this.getFormData();
  var self = this;
  
  this._subscribers.forEach(function(callback) {
    try {
      callback(formData);
    } catch (err) {
      console.error('[FormDataProvider] Error in subscriber:', err);
    }
  });
};

FormDataProvider.$inject = ['form', 'eventBus'];