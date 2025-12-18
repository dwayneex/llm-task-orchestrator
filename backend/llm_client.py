import litellm
import os
import logging

logger = logging.getLogger(__name__)

class LLMClient:
    def __init__(self):
        self.api_key = os.getenv("OPENAI_API_KEY")
        if not self.api_key:
            logger.warning("OPENAI_API_KEY not set, using mock responses")
        
        # Configure litellm
        litellm.set_verbose = False
    
    async def execute_prompt(self, prompt: str) -> str:
        """
        Execute a prompt using the LLM and return the response.
        
        Args:
            prompt: The natural language prompt to send to the LLM
            
        Returns:
            The LLM's response as a string
            
        Raises:
            Exception: If the LLM call fails
        """
        if not self.api_key:
            # Mock response for testing
            logger.info("Using mock LLM response")
            return f"Mock LLM response for prompt: '{prompt[:50]}...'"
        
        try:
            # Use litellm to call OpenAI GPT-4
            response = litellm.completion(
                model="gpt-4",
                messages=[
                    {"role": "system", "content": "You are a helpful assistant that provides clear and concise responses."},
                    {"role": "user", "content": prompt}
                ],
                api_key=self.api_key,
                max_tokens=1000,
                temperature=0.7
            )
            
            content = response.choices[0].message.content
            logger.info(f"LLM response generated successfully (length: {len(content)} chars)")
            return content
            
        except Exception as e:
            logger.error(f"LLM execution failed: {e}")
            raise Exception(f"LLM execution failed: {str(e)}")
