with open('frontend/src/data/mockData.ts', encoding='utf-8') as f:
    for idx, line in enumerate(f, 1):
        if 'CAMERAS_108' in line:
            print(f'{idx}: {line.strip()[:100]}')
