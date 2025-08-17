import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { BarChart3, GitBranch, Users, Clock } from 'lucide-react'

export default function Home() {
  const { user } = useAuth()

  const features = [
    {
      icon: BarChart3,
      title: 'Advanced Analytics',
      description: 'Get detailed insights into your repository activity, commit patterns, and development trends.'
    },
    {
      icon: GitBranch,
      title: 'Repository Analysis',
      description: 'Analyze any Git repository to understand code evolution and contributor behavior.'
    },
    {
      icon: Users,
      title: 'Team Insights',
      description: 'Track team productivity, identify key contributors, and optimize collaboration.'
    },
    {
      icon: Clock,
      title: 'Work Patterns',
      description: 'Discover work patterns, peak productivity hours, and development cycles.'
    }
  ]

  return (
    <div className="max-w-7xl mx-auto">
      {/* Hero Section */}
      <div className="text-center py-16">
        <h1 className="text-4xl md:text-6xl font-bold text-gray-900 dark:text-white mb-6">
          Analyze Your
          <span className="text-blue-600 dark:text-blue-400"> Git Repositories</span>
        </h1>
        <p className="text-xl text-gray-600 dark:text-gray-300 mb-8 max-w-3xl mx-auto">
          Get deep insights into your development workflow, team productivity, and code evolution 
          with our powerful Git repository analysis platform.
        </p>
        
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          {user ? (
            <Link
              to="/dashboard"
              className="px-8 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
            >
              Go to Dashboard
            </Link>
          ) : (
            <>
              <Link
                to="/register"
                className="px-8 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                Get Started
              </Link>
              <Link
                to="/login"
                className="px-8 py-3 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors font-medium"
              >
                Sign In
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Features Section */}
      <div className="py-16">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">
            Powerful Features
          </h2>
          <p className="text-lg text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
            Everything you need to understand and optimize your development workflow
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
          {features.map((feature, index) => {
            const Icon = feature.icon
            return (
              <div key={index} className="text-center p-6 rounded-lg bg-white dark:bg-gray-800 shadow-sm border border-gray-200 dark:border-gray-700">
                <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center mx-auto mb-4">
                  <Icon className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                  {feature.title}
                </h3>
                <p className="text-gray-600 dark:text-gray-300 text-sm">
                  {feature.description}
                </p>
              </div>
            )
          })}
        </div>
      </div>

      {/* CTA Section */}
      {!user && (
        <div className="py-16 text-center bg-blue-50 dark:bg-blue-900/20 rounded-2xl">
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">
            Ready to get started?
          </h2>
          <p className="text-lg text-gray-600 dark:text-gray-300 mb-8">
            Join thousands of developers who trust our platform for repository analysis
          </p>
          <Link
            to="/register"
            className="px-8 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium inline-block"
          >
            Create Free Account
          </Link>
        </div>
      )}
    </div>
  )
}