import os
import logging

logger = logging.getLogger(__name__)

def save_full_kinetics600_class_list(label_map_path: str, output_path: str = "kinetics_600_classes.csv"):
    """
    Save the entire Kinetics-600 class index and names to a CSV file.
    """
    try:
        if not os.path.isfile(label_map_path):
            raise FileNotFoundError(f"Label map file not found: {label_map_path}")
        
        with open(label_map_path, "r", encoding="utf-8") as src, open(output_path, "w", encoding="utf-8") as dst:
            dst.write("class_index,class_name\n")
            for line in src:
                line = line.strip()
                if not line:
                    continue
                # Adjust parsing depending on your file format; assuming "index, name"
                parts = line.split(",", 1)
                if len(parts) != 2:
                    logger.warning(f"Skipping invalid line: {line}")
                    continue
                idx, name = parts
                idx = idx.strip()
                name = name.strip().strip('"')
                dst.write(f"{idx},{name}\n")
        
        logger.info(f"Full Kinetics-600 class list saved to {output_path}")
        print(f"Saved full Kinetics‑600 class list to: {output_path}")
    
    except Exception as e:
        logger.error(f"Error saving Kinetics‑600 class list: {e}")
        print(f"Error: {e}")


if __name__ == "__main__":
    label_map_path = "kinetics_600_labels.txt"
    save_full_kinetics600_class_list(label_map_path)