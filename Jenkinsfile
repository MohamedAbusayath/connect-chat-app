
pipeline {
    agent {
        label 'agent-node'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Build Application') {
            steps {
                sh 'docker compose -p chat-application build backend frontend'
            }
        }

        stage('Deploy Application') {
            steps {
                sh 'docker compose -p chat-application up -d --no-deps --force-recreate backend frontend'
            }
        }

        stage('Verify Deployment') {
            steps {
                sh '''
                    docker compose -p chat-application ps
                    docker logs --tail 20 backend-container
                    docker logs --tail 20 chat-app1
                '''
            }
        }
    }

    post {
        always {
            script {
                def status = currentBuild.currentResult

                withCredentials([
                    string(credentialsId: 'telegram-bot-token', variable: 'BOT_TOKEN'),
                    string(credentialsId: 'telegram-chat-id', variable: 'CHAT_ID')
                ]) {
                    def repo = sh(
                        script: "basename -s .git \"$(git config --get remote.origin.url)\"",
                        returnStdout: true
                    ).trim()

                    def commitMsg = sh(
                        script: "git log -1 --pretty=%s",
                        returnStdout: true
                    ).trim()

                    def committedBy = sh(
                        script: "git log -1 --pretty=%an",
                        returnStdout: true
                    ).trim()

                    def message = """🚀 Jenkins Deployment

Status: ${status}
Repository: ${repo}
Build Number: #${env.BUILD_NUMBER}
Commit Message: ${commitMsg}
Committed By: ${committedBy}

Build URL: ${env.BUILD_URL}"""

                    try {
                        sh(
                            script: '''
                                curl -sS --fail -X POST \
                                "https://api.telegram.org/bot${BOT_TOKEN}/sendMessage" \
                                --data-urlencode "chat_id=${CHAT_ID}" \
                                --data-urlencode "text=${MESSAGE}"
                            ''',
                            environment: ["MESSAGE=${message}"]
                        )
                    } catch (err) {
                        echo "Telegram notification failed: ${err.getMessage()}"
                    }
                }
            }
        }
    }
}
