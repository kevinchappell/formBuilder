import control from '../control'
import { trimObj } from '../utils'

/**
 * Text input class
 * Output a <input type="text" ... /> form element
 * @extends control
 */
export default class controlSelect extends control {
  /**
   * definition
   * @return {Object} select control definition
   */
  static get definition() {
    return {
      inactive: ['checkbox'],
      mi18n: {
        minSelectionRequired: 'minSelectionRequired',
      },
    }
  }

  /**
   * build a select DOM element, supporting other jquery text form-control's
   * @return {Object} DOM Element to be injected into the form.
   */
  build() {
    const options = []
    const { values, value, placeholder, inline, other, toggle, ...data } = this.config
    // config.type holds the subtype if one is set, for these types the subtype doesn't change the markup
    const type = this.type
    delete data.type
    const optionType = type.replace('-group', '')
    const isSelect = type === 'select'
    if (data.multiple || type === 'checkbox-group') {
      data.name = data.name + '[]'
    }

    if ((type === 'checkbox-group' || type === 'radio-group') && data.required) {
      const self = this
      const defaultOnRender = this.onRender.bind(this)
      this.onRender = function () {
        defaultOnRender()
        self.groupRequired()
      }
    }

    delete data.title

    if (values) {
      // if a placeholder is specified, add it to the top of the option list
      if (placeholder && isSelect) {
        options.push(
          this.markup('option', placeholder, {
            disabled: true,
            selected: true,
            value: '',
          }),
        )
      }

      // process the rest of the options
      for (let i = 0; i < values.length; i++) {
        let option = values[i]
        if (typeof option === 'string') {
          option = { label: option, value: option }
        }
        const { label = '', ...optionAttrs } = option
        optionAttrs.id = `${data.id}-${i}`

        // don't select this option if a placeholder is defined
        if (!optionAttrs.selected || placeholder) {
          delete optionAttrs.selected
        }

        // if a value is defined at select level, select this attribute
        if (typeof value !== 'undefined' && optionAttrs.value === value) {
          optionAttrs.selected = true
        }

        if (isSelect) {
          const o = this.markup('option', document.createTextNode(label), optionAttrs)
          options.push(o)
        } else {
          const labelContents = [label]
          let wrapperClass = `formbuilder-${optionType}`
          if (inline) {
            wrapperClass += '-inline'
          }
          optionAttrs.type = optionType
          if (optionAttrs.selected) {
            optionAttrs.checked = 'checked'
            delete optionAttrs.selected
          }
          const input = this.markup('input', null, Object.assign({}, data, optionAttrs))
          const labelAttrs = { for: optionAttrs.id }
          let output = [input, this.markup('label', labelContents, labelAttrs)]
          if (toggle) {
            delete labelAttrs.for
            labelAttrs.className = 'kc-toggle'
            labelContents.unshift(input, this.markup('span'))
            output = this.markup('label', labelContents, labelAttrs)
          }

          const wrapper = this.markup('div', output, { className: wrapperClass })
          options.push(wrapper)
        }
      }

      // if configured to display an 'other' option, prepare the elements
      if (!isSelect && other) {
        const otherOptionAttrs = {
          id: `${data.id}-other`,
          className: `${data.className ?? ''} other-option`,
          value: '',
        }

        let wrapperClass = `formbuilder-${optionType}`
        if (inline) {
          wrapperClass += '-inline'
        }

        const optionAttrs = Object.assign({}, data, otherOptionAttrs)
        optionAttrs.type = optionType

        const primaryInput = this.markup('input', null, optionAttrs)
        const otherValAttrs = {
          type: 'text',
          events: {
            input: evt => {
              primaryInput.value = evt.target.value
            },
          },
          id: `${otherOptionAttrs.id}-value`,
          className: 'other-val',
        }
        const otherText = document.createTextNode(control.mi18n('other'))
        const otherValInput = this.markup('input', null, otherValAttrs)
        let output
        if (toggle) {
          // the toggle styles hide every input inside .kc-toggle, so the text input stays outside the label
          const toggleLabel = this.markup('label', [primaryInput, this.markup('span'), otherText], { className: 'kc-toggle' })
          output = [toggleLabel, otherValInput]
        } else {
          output = [primaryInput, this.markup('label', [otherText, otherValInput], { for: optionAttrs.id })]
        }
        const wrapper = this.markup('div', output, { className: wrapperClass })
        options.push(wrapper)
      }
    }

    // build & return the DOM elements
    if (type === 'select') {
      this.dom = this.markup(optionType, options, trimObj(data, true))
    } else {
      let className = type
      if (inline) {
        className += ` ${className}--inline`
      }
      this.dom = this.markup('div', options, { className })
    }
    return this.dom
  }

  /**
   * setCustomValidity for checkbox-group
   */
  groupRequired() {
    const allInputs = this.element.getElementsByTagName('input')
    const checkboxes = this.element.querySelectorAll('input:not([type=text])')
    const otherCheckbox = this.element.querySelector('.other-option')
    const otherValue = this.element.querySelector('.other-val')
    const setValidity = (checkbox, isValid) => {
      const minReq = control.mi18n('minSelectionRequired', 1)
      if (isValid) {
        checkbox.setCustomValidity('')
      } else {
        checkbox.setCustomValidity(minReq)
      }
    }
    const toggleRequired = (checkboxes, otherCheckbox, otherValue, isValid) => {
      Array.prototype.forEach.call(checkboxes, cb => {
        if (isValid) {
          cb.removeAttribute('required')
        } else {
          cb.setAttribute('required', 'required')
        }
        setValidity(cb, isValid)
      })

      if (otherCheckbox) {
        if (otherCheckbox.checked) {
          otherValue.setAttribute('required', 'required')
        } else {
          otherValue.removeAttribute('required')
        }
      }
    }

    const toggleValid = () => {
      const isValid = [].some.call(checkboxes, cb => cb.checked)
      toggleRequired(checkboxes, otherCheckbox, otherValue, isValid)
    }

    for (let i = allInputs.length - 1; i >= 0; i--) {
      allInputs[i].addEventListener('change', toggleValid)
    }
    toggleValid()
  }

  /**
   * onRender callback
   */
  onRender() {
    // Set userData if available
    if (this.config.userData) {
      const selectedOptions = this.config.userData.slice()

      if (this.type === 'select') {
        $(this.dom)
          .val(selectedOptions)
          .prop('selected', true)
      } else if (this.type.endsWith('-group')) {
        if (this.type === 'checkbox-group') {
          //clear all checked elements prior to setting them from userData
          this.dom.querySelectorAll('input[type=checkbox]').forEach(input => {
            input.removeAttribute('checked')
          })
        }
        this.dom.querySelectorAll('input').forEach(input => {
          if (input.classList.contains('other-val')) {
            return
          }

          for (let i = 0; i < selectedOptions.length; i++) {
            if (input.value === selectedOptions[i]) {
              input.setAttribute('checked', 'checked')
              selectedOptions.splice(i, 1) // Remove this item from the list
              break
            }
          }

          // Did not find a match for the selectedOption, see if this is an "other"
          if (input.id.endsWith('-other') && selectedOptions.length > 0) {
            const otherVal = this.dom.querySelector(`#${input.id}-value`)

            // set the other value
            input.setAttribute('checked', 'checked')
            otherVal.value = input.value = selectedOptions[0]
            // show other value
            otherVal.style.display = 'inline-block'
          }
        })
      }
    }
  }
}

// register this control for the following types & text subtypes
control.register(['select', 'checkbox-group', 'radio-group', 'checkbox'], controlSelect)
