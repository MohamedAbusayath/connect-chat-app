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
                sh 'docker compose build backend frontend'
            }
        }

        stage('Deploy Application') {
            steps {
                sh 'docker compose up -d --no-deps --force-recreate backend frontend'
            }
        }

        stage('Verify Deployment') {
            steps {
                sh '''
                    docker compose ps
                    docker logs --tail 20 backend-container
                    docker logs --tail 20 chat-app1
                '''
            }
        }
    }
}
