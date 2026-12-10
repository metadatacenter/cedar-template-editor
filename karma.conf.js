module.exports = function (config) {
  config.set({

    basePath: 'app',

    frameworks: ['jasmine', 'requirejs'],

    files: [
      // This line is required to load html templates using the html2js preprocessor, but it generates a 'WARNING: Tried
      // to load AngularJS more than once.' message
      'bower_components/angular/angular.js',
      'bower_components/jquery/jquery.js',

      'bower_components/flow.js/dist/flow.js',
      'bower_components/ng-flow/dist/ng-flow.js',

      'scripts/keycloak/keycloak.min.js',
      'scripts/handlers/*.js',
      'scripts/unit/httpData.js',
      'scripts/unit/applicationData.js',
      'scripts/unit/cedarUserData.js',

      // bower. Keep this catch-all after the explicitly included bootstrap
      // scripts: Karma 6 uses the first matching pattern for each file.
      {pattern: 'bower_components/**/*.js', included: false},

      {pattern: 'config/**/*.json', included: false},
      {pattern: 'resources/**/*.json', included: false},
      {pattern: 'third_party_components/**/*.js', included: false},
      {pattern: 'scripts/**/*.js', included: false},
      {pattern: 'scripts/app.js', included: false},
      {pattern: 'scripts/**/*.html', included: true},
      {pattern: 'img/**/*.png', included: false},

      'test-require-config.js',

      'scripts/template-element/cedar-template-element.directive.html',
      'scripts/form/form.directive.html',
      'scripts/form/field.directive.html',
      'scripts/form/field-create/checkbox.html',
      'scripts/form/field-render/checkbox.html',
      'scripts/form/partials/*.html',
      'scripts/controlled-term/class-list.directive.html',
      'scripts/controlled-term/controlled-term.directive.html',
      'scripts/controlled-term/property-list.directive.html',
      'scripts/dashboard/dashboard.html',


    ],

    exclude: [
      '**/*.swp'
    ],

    preprocessors: {
      'scripts/**/*.html': ['ng-html2js'],
    },

    ngHtml2JsPreprocessor: {
      moduleName: "my.templates",
      cacheIdFromPath: function (filepath) {
        return filepath.replace(/^.*\/app\//, '') + '?v=karma';
      }
    },

    reporters: ['mocha', 'cedar-monitor'],
    plugins: ['karma-*', require('./scripts/test-monitor-reporter.cjs')],

    port: 9876,

    colors: true,

    logLevel: config.LOG_INFO,

    autoWatch: true,

    browserNoActivityTimeout: 100000,

    browsers: ['Chrome'],

    singleRun: false,

    customLaunchers: {
      chromeTravisCI: {
        base: 'Chrome',
        flags: ['--no-sandbox']
      }
    }
  });

  if(process.env.TRAVIS) {
    config.browsers = ['chromeTravisCI'];
  }
}
