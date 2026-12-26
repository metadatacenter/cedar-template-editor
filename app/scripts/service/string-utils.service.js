'use strict';

define([
  'angular', 'CedarValidationPolicy',
], function (angular, policy) {
  angular.module('cedar.templateEditor.service.stringUtilsService', [])
      .service('StringUtilsService', StringUtilsService);

  StringUtilsService.$inject = ['$rootScope'];

  function StringUtilsService() {

    var service = {
      serviceId: "StringUtilsService"
    };

    service.init = function () {
    };

    service.getShortText = function getShortText(text, maxLength, finalString, emptyString) {
      if (text && text.length > 0) {
        // Converts html to plain text if needed
        var tag = document.createElement('div');
        tag.innerHTML = text;
        var plainText = tag.innerText;
        var shortened = policy.DisplayText.take(plainText, maxLength);
        if (shortened !== plainText) {
          var trimmedText = shortened;
          //re-trim if we are in the middle of a word
          var space = trimmedText.lastIndexOf(" ");
          if (space > 0) trimmedText = trimmedText.slice(0, space);
          return trimmedText + finalString;
        }
        else {
          return plainText;
        }
      }
      else {
        return emptyString;
      }
    }

    // The part of an identifier an author reads. A caDSR answer's is percent-encoded, as in "Lost%20to%20follow-up".
    service.getShortId = function(uri, maxLength) {
      var lastFragment = uri.substr(uri.lastIndexOf('/') + 1);
      var shortId = lastFragment.substr(lastFragment.lastIndexOf('#') + 1);
      try {
        shortId = decodeURIComponent(shortId);
      } catch (error) {
        // Not percent-encoded, so it is shown as it is.
      }
      if (maxLength) {
        var shortened = policy.DisplayText.take(shortId, maxLength, true);
        if (shortened !== shortId) shortId = '...' + shortened;
      }
      return shortId;
    }

    // An answer its own list defines, such as a caDSR permissible value, comes from no vocabulary. The list
    // records its source as LOCAL.
    service.isListAnswer = function (source) {
      return source === 'LOCAL';
    };

    service.getAnswerSource = function (source) {
      return service.isListAnswer(source) ? '-' : source;
    };

    return service;
  };

});
